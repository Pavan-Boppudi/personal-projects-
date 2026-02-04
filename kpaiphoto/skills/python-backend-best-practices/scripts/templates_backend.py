from __future__ import annotations

from templates_backend_app import render_app_templates
from templates_backend_api import render_api_templates
from templates_backend_base import render_base_templates
from templates_backend_features import render_feature_templates


def render_backend_templates(*, backend_dir: str, feature_dirs: list[str]) -> dict[str, str]:
    """
    Return templates for the `backend/` folder.

    Split across multiple modules so the skill itself stays readable and each file stays
    reasonably small.
    """
    templates: dict[str, str] = {}
    templates.update(render_base_templates())
    templates.update(render_app_templates(feature_dirs=feature_dirs))
    templates.update(render_api_templates(feature_dirs=feature_dirs))
    templates.update(render_feature_templates(feature_dirs=feature_dirs))
    return templates

