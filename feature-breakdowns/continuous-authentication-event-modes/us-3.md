# US-3: Critical Action Event Listener Setup

**Feature**: Continuous Authentication & Event Modes
**Size**: S
**Phase**: MVP
**Dependencies**: None

## Description

Implement event listener attachment for critical user actions (login, signup, transfer, etc.). When a configured action occurs, trigger event-based data transmission with complete behavioral context.

## Acceptance Criteria

- [ ] Event listeners attached to elements matching configured selectors
- [ ] Listeners support multiple event types (click, submit, custom)
- [ ] Multiple listeners can be attached for different actions
- [ ] Listeners correctly identify which action triggered
- [ ] Old listeners removed when configuration changes
- [ ] Listeners only attached when critical_actions configured

### Completeness Additions

- [ ] Behavior is deterministic and auditable (stable reason codes/counters where applicable).
- [ ] Feature respects `privacy.collection_tier` and consent gating (never collects/transmits when blocked).
- [ ] No prohibited data is collected/transmitted (no secrets, no raw input/DOM text/clipboard, no screenshots/audio/video).
- [ ] Errors are fail-safe (no uncaught exceptions) and degraded behavior is explicitly recorded.
- [ ] Performance remains within stated budgets (no long tasks on hot paths; bounded work and memory).
- [ ] No third-party network calls occur (only configured endpoints, if any).

## Technical Tasks

- [ ] Create `EventController.ts` class (S)
- [ ] Implement `attachCriticalActions()` method (M)
- [ ] Add DOM element selection via querySelector (S)
- [ ] Implement event listener registration (S)
- [ ] Add listener tracking map for cleanup (S)
- [ ] Implement `detachAllListeners()` cleanup method (S)
- [ ] Add action trigger callback (onActionTriggered) (XS)
- [ ] Implement selector validation (warn if no elements found) (S)
- [ ] Add event type support (click, submit, change, custom) (S)
- [ ] Add console logging for listener lifecycle (XS)

### Integration & Hardening Additions

- [ ] **Wire config + defaults** (S) - Connect to config, validate inputs, and document defaults.
- [ ] **Diagnostics counters + reason codes** (S) - Add bounded counters and stable reason codes for degraded paths.
- [ ] **Fail-safe wrappers** (S) - Guard external API calls with safe wrappers/timeouts (where applicable).
- [ ] **Privacy/consent gating** (S) - Ensure capture-time suppression and tiering are enforced consistently.
- [ ] **Size/perf budgets** (S) - Ensure bounded memory/queue usage and hot-path work stays minimal.
- [ ] **Test harness coverage** (M) - Add/expand unit + integration tests for happy/error/edge/perf/privacy paths.
- [ ] **Docs + examples** (XS) - Update docs/readme snippets and include an integration example if relevant.

## Test Cases

### Happy Path

- **TC-001**: Single listener attached successfully
  - Given: critical_actions = [{ name: 'login', selector: '#loginBtn', event: 'click' }]
  - When: EventController initialized
  - Then: Click listener attached to #loginBtn

- **TC-002**: Listener fires when element clicked
  - Given: Listener attached to #loginBtn
  - When: User clicks #loginBtn
  - Then: Callback invoked with action name 'login'

- **TC-003**: Multiple listeners attached for different actions
  - Given: critical_actions = [{ name: 'login', selector: '#loginBtn' }, { name: 'signup', selector: '#signupBtn' }]
  - When: EventController initialized
  - Then: Two listeners attached to different elements

- **TC-004**: Each action triggers independently
  - Given: Multiple listeners attached
  - When: #loginBtn clicked, then #signupBtn clicked
  - Then: Two separate callbacks fired with correct action names

- **TC-005**: Default event type is 'click'
  - Given: critical_actions = [{ name: 'submit', selector: '#form' }] (no event specified)
  - When: Listener attached
  - Then: 'click' event listener attached

- **TC-006**: Custom event type supported
  - Given: critical_actions = [{ name: 'form_submit', selector: '#form', event: 'submit' }]
  - When: Listener attached
  - Then: 'submit' event listener attached

### Error Cases

- **TC-010**: Selector not found in DOM
  - Given: critical_actions = [{ name: 'action', selector: '#nonexistent' }]
  - When: attachCriticalActions() called
  - Then: Warning logged, no listener attached, no error thrown

- **TC-011**: Invalid selector syntax
  - Given: critical_actions = [{ name: 'action', selector: '###invalid' }]
  - When: attachCriticalActions() called
  - Then: Error caught, warning logged, continue processing

- **TC-012**: Missing selector field
  - Given: critical_actions = [{ name: 'action', event: 'click' }] (no selector)
  - When: attachCriticalActions() called
  - Then: Warning logged, action skipped

- **TC-013**: Missing name field
  - Given: critical_actions = [{ selector: '#btn', event: 'click' }] (no name)
  - When: attachCriticalActions() called
  - Then: Warning logged, action skipped

- **TC-014**: Empty critical_actions array
  - Given: critical_actions = []
  - When: attachCriticalActions() called
  - Then: No listeners attached, no errors

- **TC-015**: Null or undefined critical_actions
  - Given: critical_actions = null
  - When: attachCriticalActions() called
  - Then: No listeners attached, no errors

### Edge Cases

- **TC-020**: Multiple elements match same selector
  - Given: critical_actions = [{ name: 'click', selector: '.btn' }], 3 elements with class 'btn'
  - When: Listeners attached
  - Then: Listener attached to all 3 elements

- **TC-021**: Element added to DOM after initialization
  - Given: Listener attached to #dynamicBtn (doesn't exist yet)
  - When: #dynamicBtn added to DOM later
  - Then: No listener on new element (requires re-attachment)

- **TC-022**: Element removed from DOM after listener attached
  - Given: Listener attached to #tempBtn
  - When: #tempBtn removed from DOM
  - Then: Listener removed with element, no errors

- **TC-023**: Same selector used for multiple actions
  - Given: critical_actions = [{ name: 'action1', selector: '#btn' }, { name: 'action2', selector: '#btn' }]
  - When: Listeners attached
  - Then: Both listeners attached to same element

- **TC-024**: Listener attached to <body> element
  - Given: critical_actions = [{ name: 'body_click', selector: 'body' }]
  - When: Listener attached
  - Then: Listener attached successfully to body

- **TC-025**: Listener attached to <input> element
  - Given: critical_actions = [{ name: 'input_change', selector: '#username', event: 'change' }]
  - When: Listener attached
  - Then: Change listener attached to input field

- **TC-026**: Re-attaching listeners (detach old, attach new)
  - Given: Listeners already attached for action set A
  - When: attachCriticalActions() called with action set B
  - Then: Old listeners removed, new listeners attached

- **TC-027**: Detaching when no listeners attached
  - Given: No listeners currently attached
  - When: detachAllListeners() called
  - Then: No errors, no-op

### Performance Tests

- **TC-030**: Attaching 10 listeners is fast
  - Given: 10 critical actions configured
  - When: Listeners attached
  - Then: All attachments complete < 50ms

- **TC-031**: Event listener overhead is minimal
  - Given: Listener attached to frequently clicked element
  - When: Element clicked 100 times
  - Then: No performance degradation

- **TC-032**: Detaching 50 listeners is fast
  - Given: 50 listeners attached
  - When: detachAllListeners() called
  - Then: All detached < 20ms

- **TC-033**: Memory cleanup after detach
  - Given: Listeners attached then detached
  - When: Check memory usage
  - Then: Listener references cleaned up, no leaks

### Security Tests

- **TC-040**: Listener callback cannot be tampered
  - Given: Listener attached with callback
  - When: Attempt to modify callback from outside
  - Then: Original callback executes, tampering prevented

- **TC-041**: Action name validated before transmission
  - Given: Malicious action name with XSS payload
  - When: Action triggered
  - Then: Action name sanitized before use

- **TC-042**: Selector injection prevented
  - Given: Selector contains malicious code
  - When: querySelector called
  - Then: Selector treated as string literal, code not executed

### Browser Compatibility Tests

- **TC-050**: querySelectorAll works in Chrome
  - Given: Chrome browser
  - When: Selectors queried
  - Then: Elements found correctly

- **TC-051**: querySelectorAll works in Firefox
  - Given: Firefox browser
  - When: Selectors queried
  - Then: Elements found correctly

- **TC-052**: querySelectorAll works in Safari
  - Given: Safari browser
  - When: Selectors queried
  - Then: Elements found correctly

- **TC-053**: Event listeners work cross-browser
  - Given: Various browsers
  - When: addEventListener called
  - Then: Listeners work consistently

## Coverage Checklist

- [ ] Happy path covered
- [ ] Error handling + degraded-mode reason codes covered
- [ ] Edge cases (private mode, SPA re-init/BFCache) covered
- [ ] Performance budgets validated (no long tasks on hot paths)
- [ ] Security/privacy invariants validated (no prohibited data, no secret leakage)
- [ ] Cross-browser/accessibility considerations validated

## Implementation Notes

**Event Controller Structure:**
```typescript
class EventController {
  private criticalActions: CriticalAction[] = [];
  private attachedListeners: Map<HTMLElement, EventListener> = new Map();

  attachCriticalActions(actions: CriticalAction[]): void {
    // Remove old listeners first
    this.detachAllListeners();

    if (!actions || actions.length === 0) {
      return;
    }

    this.criticalActions = actions;

    // Attach new listeners
    for (const action of actions) {
      this.attachActionListener(action);
    }
  }

  private attachActionListener(action: CriticalAction): void {
    // Validate required fields
    if (!action.name) {
      console.warn('kbio: Critical action missing required "name" field');
      return;
    }

    if (!action.selector) {
      console.warn(`kbio: Critical action '${action.name}' missing selector`);
      return;
    }

    // Find elements
    const elements = document.querySelectorAll(action.selector);
    if (elements.length === 0) {
      console.warn(`kbio: No elements found for selector: ${action.selector}`);
      return;
    }

    // Attach listener to all matching elements
    const eventType = action.event || 'click';
    for (const element of Array.from(elements)) {
      const listener = () => this.onActionTriggered(action);
      element.addEventListener(eventType, listener);
      this.attachedListeners.set(element as HTMLElement, listener);

      console.log(`kbio: Attached '${action.name}' listener to ${action.selector}`);
    }
  }

  private onActionTriggered(action: CriticalAction): void {
    console.log(`kbio: Critical action triggered: ${action.name}`);
    // Notify TransmissionManager
    this.transmissionCallback(action.name);
  }

  private detachAllListeners(): void {
    for (const [element, listener] of this.attachedListeners.entries()) {
      element.removeEventListener('click', listener); // Should track event type
      element.removeEventListener('submit', listener);
      element.removeEventListener('change', listener);
    }
    this.attachedListeners.clear();
  }
}
```

**CriticalAction Interface:**
```typescript
interface CriticalAction {
  name: string;           // Required: action identifier
  selector: string;       // Required: CSS selector
  event?: string;         // Optional: event type (default: 'click')
  url?: string;           // Optional: URL filter (US-15)
  url_pattern?: RegExp;   // Optional: URL pattern (US-15)
}
```

**Considerations:**
- Use `querySelectorAll` to support multiple matching elements
- Track event type per listener for proper cleanup
- Validate all fields before attaching
- Log warnings for configuration issues but continue processing
- Clear map on detach to prevent memory leaks

## Related Stories

- **Blocks**: US-4 (event transmission uses these listeners)
- **Blocks**: US-14 (multiple actions builds on this)
- **Blocks**: US-15 (URL pattern filtering extends this)
- **Blocked By**: None
- **Related**: US-13 (page configs may change listeners)
