import hashlib
import os
from pathlib import Path
import re
import ssl
from urllib.parse import unquote
import uuid

import asyncpg
from dotenv import load_dotenv

# Load environment variables from repo root .env
REPO_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(dotenv_path=REPO_ROOT / ".env")

DATABASE_TYPE = os.getenv("DATABASE_TYPE", "postgres").lower()
DB_HOST = os.getenv("POSTGRES_HOST") or os.getenv("DB_HOST")
DB_PORT = os.getenv("POSTGRES_PORT") or os.getenv("DB_PORT")
DB_NAME = os.getenv("POSTGRES_DB") or os.getenv("DB_DATABASE")
DB_USER = os.getenv("DB_ADMIN_USERNAME") or os.getenv("POSTGRES_USER") or os.getenv("DB_USERNAME")
DB_PASSWORD = os.getenv("DB_ADMIN_PASSWORD") or os.getenv("POSTGRES_PASSWORD") or os.getenv("DB_PASSWORD")
if DB_PASSWORD:
    DB_PASSWORD = DB_PASSWORD.strip()
    if len(DB_PASSWORD) >= 2 and DB_PASSWORD[0] == DB_PASSWORD[-1] and DB_PASSWORD[0] in {"'", '"'}:
        DB_PASSWORD = DB_PASSWORD[1:-1]
    if "%" in DB_PASSWORD:
        DB_PASSWORD = unquote(DB_PASSWORD)
DB_SCHEMA = "kbio"

# Password hashing with SHA-512 (no salt)
def hash_password(password: str) -> str:
    hash_obj = hashlib.sha512()
    hash_obj.update(password.encode('utf-8'))
    return hash_obj.hexdigest()

# Password strength validation (at least 8 chars, upper, lower, digit, special)
def is_password_strong(password: str) -> bool:
    if len(password) < 8:
        return False
    if not re.search(r"[A-Z]", password):
        return False
    if not re.search(r"[a-z]", password):
        return False
    if not re.search(r"[0-9]", password):
        return False
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False
    return True

def generate_uuid() -> str:
    return str(uuid.uuid4())

async def get_db_pool():
    if not hasattr(get_db_pool, "pool"):
        if DATABASE_TYPE not in {"postgres", "postgresql"}:
            raise ValueError(
                "Async pool is only available when DATABASE_TYPE=postgres/postgresql."
            )
        # Validate database credentials are set
        if not all([DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD]):
            missing = []
            if not DB_HOST: missing.append("DB_HOST")
            if not DB_PORT: missing.append("DB_PORT")
            if not DB_NAME: missing.append("DB_DATABASE")
            if not DB_USER: missing.append("DB_USERNAME")
            if not DB_PASSWORD: missing.append("DB_PASSWORD")
            raise ValueError(f"Missing required database environment variables: {', '.join(missing)}. Please check your .env file.")
        
        # SSL is optional (controlled by POSTGRES_USE_SSL/DB_USE_SSL).
        db_use_ssl = os.getenv("POSTGRES_USE_SSL", os.getenv("DB_USE_SSL", "false")).lower() == "true"
        ssl_arg = {}
        if db_use_ssl:
            ssl_arg = {"ssl": ssl.create_default_context()}

        # Get pool configuration from environment or use defaults
        max_size = int(os.getenv("DB_POOL_MAX_SIZE", "5"))  # Max connections in pool
        min_size = int(os.getenv("DB_POOL_MIN_SIZE", "5"))  # Min connections in pool
        max_queries = int(os.getenv("DB_POOL_MAX_QUERIES", "50000"))  # Recycle connections after N queries
        max_inactive_time = float(os.getenv("DB_POOL_MAX_INACTIVE_TIME", "300.0"))  # Close idle connections after 5 minutes
        timeout = float(os.getenv("DB_POOL_TIMEOUT", "30.0"))  # Timeout for acquiring connection from pool
        connection_timeout = float(os.getenv("DB_CONNECTION_TIMEOUT", "30.0"))  # Connection establishment timeout

        # Convert port to int if it's a string
        db_port = int(DB_PORT) if isinstance(DB_PORT, str) else DB_PORT

        try:
            get_db_pool.pool = await asyncpg.create_pool(
                host=DB_HOST,
                port=db_port,
                database=DB_NAME,
                user=DB_USER,
                password=DB_PASSWORD,
                server_settings={"search_path": DB_SCHEMA},
                min_size=min_size,
                max_size=max_size,
                max_queries=max_queries,
                max_inactive_connection_lifetime=max_inactive_time,
                timeout=connection_timeout,  # Connection establishment timeout during pool init
                command_timeout=120,  # Query execution timeout (increased to 120s to handle complex queries)
                **ssl_arg
            )
        except TimeoutError as e:
            raise ConnectionError(
                f"Database connection timeout after {connection_timeout}s. "
                f"Please check if PostgreSQL is running at {DB_HOST}:{db_port} and accessible. "
                f"Original error: {str(e)}"
            )
        except asyncpg.exceptions.InvalidPasswordError as e:
            raise ConnectionError(
                f"Invalid database credentials. Please check DB_USERNAME and DB_PASSWORD in your .env file. "
                f"Original error: {str(e)}"
            )
        except asyncpg.exceptions.InvalidCatalogNameError as e:
            raise ConnectionError(
                f"Database '{DB_NAME}' does not exist. Please create the database or check DB_DATABASE in your .env file. "
                f"Original error: {str(e)}"
            )
        except Exception as e:
            raise ConnectionError(
                f"Failed to connect to database at {DB_HOST}:{db_port}. Error: {str(e)}. "
                f"Please verify database is running and credentials are correct."
            )
    return get_db_pool.pool 


async def close_db_pool() -> None:
    pool = getattr(get_db_pool, "pool", None)
    if pool is not None:
        await pool.close()
        delattr(get_db_pool, "pool")

async def get_user_permissions(user_id, conn):
    """
    Fetch all permissions for a user based on their roles (direct and via groups).
    Returns a permissions dict suitable for JWT.
    """
    DB_SCHEMA = "kbio"
    # 1. Get all role_ids for the user (direct and via groups)
    role_ids = set()
    # Direct user-role assignments
    rows = await conn.fetch(f"""
        SELECT role_id FROM {DB_SCHEMA}.t_us_user_role WHERE user_id = $1
    """, user_id)
    for row in rows:
        role_ids.add(row["role_id"])
    # Roles via group membership
    rows = await conn.fetch(f"""
        SELECT ra.role_id
        FROM {DB_SCHEMA}.t_us_group_member gm
        JOIN {DB_SCHEMA}.t_rl_role_assignment ra ON gm.group_id = ra.group_id
        WHERE gm.user_id = $1
    """, user_id)
    for row in rows:
        role_ids.add(row["role_id"])
    if not role_ids:
        return {"platform": {}}
    # 2. Get all features/permissions for these roles
    rows = await conn.fetch(f"""
        SELECT f.feature_code, rf.permission_code
        FROM {DB_SCHEMA}.t_rl_role_feature rf
        JOIN {DB_SCHEMA}.t_ft_feature f ON rf.feature_id = f.id
        WHERE rf.role_id = ANY($1::int[])
    """, list(role_ids))
    # 3. Build permissions dict
    permissions = {"platform": {}}
    for row in rows:
        permissions["platform"][row["feature_code"]] = row["permission_code"]
    return permissions 


async def get_compliance_role_mapping(user_uuid, conn):
    """
    Returns a compliance role mapping for the user:
    {
        "is_org_creator_role": true/false,
        "default_org_code": str or None,
        "orgs": [
            {
                "org_short_code": str,
                "roles": [str, ...],
                "is_default_org": bool
            },
            ...
        ]
    }
    """
    DB_SCHEMA = "kbio"
    rows = await conn.fetch(f"""
        SELECT org_short, role_short_code, is_default_org
        FROM {DB_SCHEMA}.t_rl_role_assignment_v2
        WHERE user_uuid = $1
    """, user_uuid)
    orgs_map = {}
    is_org_creator_role = False
    default_org_code = None
    for row in rows:
        org_code = row["org_short"]
        role = row["role_short_code"]
        is_default = row["is_default_org"]
        if org_code not in orgs_map:
            orgs_map[org_code] = {
                "org_short_code": org_code,
                "roles": [],
                "is_default_org": is_default
            }
        orgs_map[org_code]["roles"].append(role)
        if role == "ORG_CREATOR":
            is_org_creator_role = True
        if is_default:
            default_org_code = org_code
            orgs_map[org_code]["is_default_org"] = True
    return {
        "is_org_creator_role": is_org_creator_role,
        "default_org_code": default_org_code,
        "orgs": list(orgs_map.values())
    }
