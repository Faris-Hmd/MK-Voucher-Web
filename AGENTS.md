# MK-Voucher-Web Developer Guidelines & Skills

## Core Commands
* **Type Checking**: `npx tsc --noEmit`
* **Production Build**: `npm run build`

## Styling & Layout System (`src/styles/theme.css`)
* **Unified Card Styling**: Apply the `.list-item-card` class to standard list items across all views (Vouchers, Profiles, Batch, APs, Scans).
* **Card Dimensions**: card padding is `12px 16px`, and `min-height` is `58px` to prevent layout shift.
* **Standard Grid Columns**:
  * Desktop/Tablet: `grid-template-columns: 32px 1.5fr 0.7fr 1.2fr 1.8fr 32px`
    1. Icon Column (32px): Main device icon & status indicator dot.
    2. Name Column (1.5fr): Shows Hostname vertically. IP address belongs in details modal.
    3. Marks Column (0.7fr): AP badge or Inactive badge.
    4. Profile Column (1.2fr): Custom profile tags. Voucher code is deferred to details modal.
    5. Time & Traffic Column (1.8fr): Monospace traffic and duration metrics.
    6. Action Column (32px): Info (`i`) button triggering the details modal.
  * Mobile Grid (<= 480px): Hide the Marks column. Use a 5-column layout: `grid-template-columns: 32px 1.3fr 1fr 1.5fr 28px`.
* **Badges Layout**: Always apply `white-space: nowrap;` to badge classes (e.g. `.badge-time`, `.badge-traffic`, `.badge-profile`, `.badge-unlimited`) to prevent text wrapping on small viewports.
* **Mobile Hardening**:
  * **Hover States**: Never use transition translations (e.g., `transform: translateY(...)` or extra shadows) on hover for interactive lists. This causes sticky touch states on mobile devices. Use a subtle background color shift (`background-color: var(--secondary)`) instead.
  * **Loading Indicator**: Do not use blocking full-screen loading spinners. Render a non-blocking top-center glassmorphic loading badge with `pointer-events: none` so users can still interact with the page during background refreshes.

## AP Identification & Sorting
* **AP Detection Rules**:
  * Cross-reference MAC addresses with bypassed IP bindings matching patterns like `AP:`, `ap bypassed`, `tp-link ap`, `ruijie ap`.
  * Scan device hostnames for common vendor string patterns: `eap225`, `cpe510`, `ruijie`, `grandstream`, `unifi`.
  * Style matches with a purple `[Wifi] AP` badge and default `Wifi` icon.
  * Initialize the comment field in the bypass dialog with the scanned device name by default.
* **Sorting Hierarchy**:
  1. **Online/Offline**: Active (online) clients first.
  2. **Custom Profiles**: Authenticated users with custom profiles/vouchers.
  3. **Default Profiles**: Unauthenticated online users on the `default` profile.
  4. **Access Points**: Online APs grouped below standard client listings.
  5. **Fallback**: Alphabetical.

## VPS Configurations
* VPS hostname: `2a02-4780-7-43e7--1.sslip.io` (handles dual-stack Nginx IPv4/IPv6).
* Fallback API/Provisioning IP: `187.127.234.201`

## Exclusions & Workflow Simplification
* Do not create planning artifacts (`implementation_plan.md`), task checklists (`task.md`), or walkthrough artifacts (`walkthrough.md`) for this project. Proceed directly to execution and verification.
* NEVER run the browser subagent, browser tools, or browser inspect.

