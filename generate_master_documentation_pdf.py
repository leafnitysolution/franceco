import os
import subprocess
import shutil

# Preferred PDF renderer: Microsoft Edge or Google Chrome headless
EDGE_PATH = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

def get_browser_path():
    if os.path.exists(EDGE_PATH):
        return EDGE_PATH
    if os.path.exists(CHROME_PATH):
        return CHROME_PATH
    raise FileNotFoundError("Neither Microsoft Edge nor Google Chrome was found for PDF generation.")

DOCS_DIR = os.path.abspath("docs")
os.makedirs(DOCS_DIR, exist_ok=True)

COMMON_CSS = """
@page {
    size: A4;
    margin: 16mm 14mm 16mm 14mm;
    @top-right {
        content: "FranceGo VIP Transfers & Tours | Technical Platform Documentation";
        font-size: 8pt;
        color: #64748b;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    @bottom-left {
        content: "FranceGo VIP Transfers & Tours — System Specification & Operations Manual";
        font-size: 8pt;
        color: #64748b;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    @bottom-right {
        content: "Page " counter(page);
        font-size: 8.5pt;
        color: #0b192c;
        font-weight: 700;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
}

* {
    box-sizing: border-box;
}

body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    line-height: 1.55;
    font-size: 11.5pt;
    margin: 0;
    padding: 0;
    background: #ffffff;
}

.page-break {
    page-break-before: always;
}

.avoid-break {
    page-break-inside: avoid;
}

h1, h2, h3, h4 {
    color: #0b192c;
    font-family: Georgia, serif;
    page-break-after: avoid;
    margin-top: 1.2em;
    margin-bottom: 0.4em;
}

h1 {
    font-size: 22pt;
    border-bottom: 2.5px solid #c5a059;
    padding-bottom: 6px;
    margin-top: 0;
}

h2 {
    font-size: 15pt;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 5px;
    color: #0b192c;
}

h3 {
    font-size: 12.5pt;
    color: #1e293b;
}

h4 {
    font-size: 11pt;
    color: #334155;
}

p {
    margin: 0.4em 0 0.7em 0;
}

ul, ol {
    margin: 0.4em 0 0.8em 1.4em;
    padding: 0;
}

li {
    margin-bottom: 0.3em;
}

table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0 16px 0;
    page-break-inside: avoid;
}

th, td {
    padding: 7px 10px;
    border: 1px solid #cbd5e1;
    text-align: left;
    font-size: 9.5pt;
}

th {
    background-color: #0b192c;
    color: #ffffff;
    font-weight: 700;
}

tr:nth-child(even) td {
    background-color: #f8fafc;
}

code {
    background: #f1f5f9;
    color: #0f172a;
    padding: 1.5px 5px;
    border-radius: 4px;
    font-size: 9pt;
    font-family: Consolas, "Courier New", monospace;
    border: 1px solid #e2e8f0;
}

pre {
    background: #0b192c;
    color: #f8fafc;
    padding: 11px 14px;
    border-radius: 8px;
    font-size: 8.5pt;
    line-height: 1.45;
    overflow-x: auto;
    page-break-inside: avoid;
    font-family: Consolas, "Courier New", monospace;
    border: 1px solid #1e293b;
}

.badge {
    display: inline-block;
    padding: 2.5px 8px;
    border-radius: 9999px;
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.badge-gold {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fde68a;
}

.badge-green {
    background: #d1fae5;
    color: #065f46;
    border: 1px solid #a7f3d0;
}

.badge-blue {
    background: #e0f2fe;
    color: #0369a1;
    border: 1px solid #bae6fd;
}

.badge-navy {
    background: #0b192c;
    color: #f8fafc;
}

.badge-purple {
    background: #f3e8ff;
    color: #6b21a8;
    border: 1px solid #e9d5ff;
}

.callout {
    border-left: 4px solid #c5a059;
    background: #fdfbf7;
    padding: 10px 14px;
    margin: 12px 0;
    border-radius: 0 8px 8px 0;
    page-break-inside: avoid;
    font-size: 10pt;
}

.callout-title {
    font-weight: 700;
    color: #9e7b3b;
    margin-bottom: 3px;
    font-size: 9.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.callout-green {
    border-left: 4px solid #16a34a;
    background: #f0fdf4;
}
.callout-green .callout-title {
    color: #15803d;
}

.callout-red {
    border-left: 4px solid #dc2626;
    background: #fef2f2;
}
.callout-red .callout-title {
    color: #b91c1c;
}

.callout-blue {
    border-left: 4px solid #2563eb;
    background: #eff6ff;
}
.callout-blue .callout-title {
    color: #1d4ed8;
}

.cover-page {
    text-align: center;
    padding-top: 50px;
    padding-bottom: 40px;
}

.cover-badge-top {
    font-family: Georgia, serif;
    font-size: 14pt;
    color: #c5a059;
    font-weight: bold;
    letter-spacing: 3px;
    margin-bottom: 12px;
}

.cover-title {
    font-size: 27pt;
    color: #0b192c;
    margin-bottom: 14px;
    font-weight: 900;
    line-height: 1.25;
    font-family: Georgia, serif;
}

.cover-subtitle {
    font-size: 12pt;
    color: #475569;
    max-width: 620px;
    margin: 0 auto 24px auto;
    line-height: 1.6;
}

.cover-meta {
    margin-top: 45px;
    border-top: 1px solid #e2e8f0;
    padding-top: 25px;
    font-size: 9.5pt;
    color: #334155;
    text-align: left;
    max-width: 600px;
    margin-left: auto;
    margin-right: auto;
    line-height: 1.8;
}

.toc-item {
    display: flex;
    justify-content: space-between;
    padding: 5px 0;
    border-bottom: 1px dotted #cbd5e1;
    font-size: 10.5pt;
}

.toc-number {
    font-weight: bold;
    color: #c5a059;
    margin-right: 8px;
}

.toc-title {
    color: #0b192c;
    font-weight: 600;
}

.step-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    margin: 10px 0;
    page-break-inside: avoid;
}

.step-header {
    font-weight: bold;
    color: #0b192c;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    font-size: 10.5pt;
}

.step-pill {
    background: #c5a059;
    color: #ffffff;
    font-size: 8pt;
    font-weight: 900;
    padding: 2px 7px;
    border-radius: 6px;
}
"""

def generate_pdf(html_content, output_pdf):
    browser_path = get_browser_path()
    temp_html = output_pdf.replace(".pdf", ".temp.html")
    with open(temp_html, "w", encoding="utf-8") as f:
        f.write(html_content)

    abs_html = os.path.abspath(temp_html)
    abs_pdf = os.path.abspath(output_pdf)

    # Use clean isolated profile to avoid interference
    user_data = os.path.abspath("scratch_pdf_profile")
    os.makedirs(user_data, exist_ok=True)

    cmd = [
        browser_path,
        "--headless",
        "--disable-gpu",
        "--no-first-run",
        f"--user-data-dir={user_data}",
        "--no-pdf-header-footer",
        f"--print-to-pdf={abs_pdf}",
        abs_html
    ]

    res = subprocess.run(cmd, capture_output=True, text=True)
    if os.path.exists(temp_html):
        os.remove(temp_html)
    if os.path.exists(user_data):
        shutil.rmtree(user_data, ignore_errors=True)

    if os.path.exists(abs_pdf):
        print(f"Successfully Generated: {abs_pdf} ({os.path.getsize(abs_pdf):,} bytes)")
        return True
    else:
        print(f"Failed to generate: {abs_pdf}. Error: {res.stderr}")
        return False

html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>FranceGo VIP Transfers & Tours — Master Platform Documentation</title>
<style>{COMMON_CSS}</style>
</head>
<body>

<!-- ========================================================================= -->
<!-- COVER PAGE                                                                -->
<!-- ========================================================================= -->
<div class="cover-page">
    <div class="cover-badge-top">FRANCEGO VIP TRANSFERS &amp; TOURS</div>
    <div class="cover-title">Complete Platform Technical Manual &amp; Deployment Guide</div>
    <div class="cover-subtitle">
        Authoritative architectural reference, B2B REST API integration manual, dynamic auto-rate pricing engine, relational database dictionary, and enterprise Linux VPS deployment manual.
    </div>

    <div style="margin: 22px 0;">
        <span class="badge badge-navy">VERSION 2.4.0 ENTERPRISE</span>
        <span class="badge badge-green">POSTGRESQL 16 NATIVE</span>
        <span class="badge badge-gold">NEXT.JS 15 APP ROUTER</span>
        <span class="badge badge-blue">REST &amp; B2B PARTNER API</span>
    </div>

    <div class="cover-meta">
        <table style="border: none; margin: 0;">
            <tr style="background: none;"><td style="border: none; padding: 4px 0; width: 35%;"><strong>Production Domain:</strong></td><td style="border: none; padding: 4px 0;"><code>https://francegotransfers.io</code></td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Dedicated VPS Server:</strong></td><td style="border: none; padding: 4px 0;"><code>srv2088392</code> (IP: <code>141.136.36.40</code>)</td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Back-Office Security Portal:</strong></td><td style="border: none; padding: 4px 0;"><code>/ffs-portal-sec-99x</code> (Encrypted Session + 20-min Auto Timeout)</td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>24/7 Operations Hotline:</strong></td><td style="border: none; padding: 4px 0;">+33 7 81 11 83 94 | <code>projet15df@outlook.fr</code></td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Release &amp; Audit Date:</strong></td><td style="border: none; padding: 4px 0;">November 2026</td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Document Status:</strong></td><td style="border: none; padding: 4px 0;"><span class="badge badge-green">OFFICIAL SYSTEM SPECIFICATION</span></td></tr>
        </table>
    </div>
</div>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- TABLE OF CONTENTS                                                         -->
<!-- ========================================================================= -->
<h1>Table of Contents</h1>

<div style="margin: 20px 0;">
    <div class="toc-item"><span class="toc-title"><span class="toc-number">1.</span> Executive Architecture &amp; System Topology</span><span>3</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">2.</span> Technology Stack &amp; Runtime Dependencies</span><span>4</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">3.</span> Customer Experience &amp; Public Front-End Modules</span><span>5</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">4.</span> Intelligent Pricing &amp; Dynamic Auto-Rate Calculation Engine</span><span>6</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">5.</span> Configurable Booking Add-Ons &amp; Extras Engine</span><span>7</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">6.</span> B2B Partner REST API Reference &amp; Integration Guide</span><span>8</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">7.</span> Internal Web Services &amp; Integration Endpoints</span><span>10</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">8.</span> Back-Office Administration Suite (<code>/ffs-portal-sec-99x</code>)</span><span>11</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">9.</span> Relational Database Schema &amp; Data Dictionary (PostgreSQL 16)</span><span>13</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">10.</span> Transactional Email &amp; WhatsApp Chauffeur Dispatch System</span><span>15</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">11.</span> Linux VPS Deployment, Hardening &amp; Production Setup Manual</span><span>16</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">12.</span> CI/CD Redeployment Pipeline, Backups &amp; Disaster Recovery</span><span>18</span></div>
</div>

<div class="callout callout-blue">
    <div class="callout-title">Document Scope &amp; Purpose</div>
    This technical manual provides a 360-degree, audit-ready operational guide for FranceGo VIP Transfers. It serves full-stack engineers, systems administrators, DevOps professionals, concierge partners, and business owners managing, extending, or redeploying the FranceGo platform.
</div>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 1. EXECUTIVE ARCHITECTURE & SYSTEM TOPOLOGY                               -->
<!-- ========================================================================= -->
<h1>1. Executive Architecture &amp; System Topology</h1>

<p>FranceGo VIP Transfers &amp; Tours is an enterprise-grade private chauffeur reservation system designed for direct consumer bookings (B2C), third-party travel agency integrations (B2B), and real-time fleet operations across Greater Paris, Île-de-France airports, Disneyland Paris, and all French regions.</p>

<h2>Architectural Topology</h2>
<pre>
                                  [ INTERNET CLIENTS ]
                                          │
                  ┌───────────────────────┴───────────────────────┐
                  ▼                                               ▼
         [ Public Passengers ]                           [ B2B API Partners ]
         (Web &amp; Mobile Browsers)                         (Hotels, OTAs, TMCs)
                  │                                               │
                  └───────────────────────┬───────────────────────┘
                                          │ HTTPS (Port 443 / TLS 1.3)
                                          ▼
                         [ NGINX HIGH-PERFORMANCE PROXY ]
                    ├── Let's Encrypt SSL Termination (Certbot)
                    ├── Gzip / Brotli Static Asset Compression
                    ├── Security Headers (HSTS, CSP, X-Frame-Options)
                    └── Local Static Uploads Cache (/uploads/)
                                          │
                                          │ HTTP (127.0.0.1:3000)
                                          ▼
                        [ NEXT.JS 15 STANDALONE RUNTIME ]
                                 (PM2 Cluster)
                    ├── App Router (React Server &amp; Client Components)
                    ├── Public Booking Engine (/ &amp; /book)
                    ├── Secure Admin Back-Office (/ffs-portal-sec-99x)
                    ├── B2B Partner REST API Gateway (/api/v1/partner/*)
                    └── Image Compression &amp; Upload Engine
                                          │
                        ┌─────────────────┴─────────────────┐
                        ▼                                   ▼
          [ POSTGRESQL 16 NATIVE DB ]             [ EXTERNAL SERVICES ]
          ├── Prisma 5 ORM Pooling                ├── Google Maps Platform
          ├── Transactional Integrity             │   ├── Routes API (Directions v2)
          ├── 14 Hubs &amp; 25 Core Routes            │   └── Places API (Autocomplete)
          ├── Bookings &amp; Reviews Tables           ├── TripAdvisor Content API
          └── Dynamic Settings Key-Value          ├── Nodemailer SMTP Relay
                                                  └── WhatsApp Chauffeur Gateway
</pre>

<h2>Core Architectural Design Principles</h2>
<ul>
    <li><strong>Zero Upfront Passenger Friction:</strong> Passengers reserve transfers without mandatory upfront credit card authorization; payment is made directly to the chauffeur on arrival in cash or by credit card.</li>
    <li><strong>Double-Layer Pricing Hierarchy:</strong> Combines static fixed-rate tables with an automated Google Routes distance engine backed by strict minimum price floors.</li>
    <li><strong>Native PostgreSQL Data Layer:</strong> The platform operates 100% on native PostgreSQL 16 (zero SQLite in production), providing complete transactional safety, ACID compliance, and indexed query performance.</li>
    <li><strong>Dual-Dispatch Automation:</strong> Every valid reservation dispatches two notifications: an HTML customer travel voucher and an operations alert with an encoded WhatsApp driver assignment link.</li>
</ul>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 2. TECHNOLOGY STACK & RUNTIME DEPENDENCIES                                -->
<!-- ========================================================================= -->
<h1>2. Technology Stack &amp; Runtime Dependencies</h1>

<p>The application is built on modern, secure, and production-tested open-source software libraries.</p>

<h2>Production Software Stack</h2>
<table>
    <tr><th>Layer</th><th>Technology</th><th>Version</th><th>Purpose &amp; Implementation</th></tr>
    <tr><td><strong>Framework</strong></td><td>Next.js (App Router)</td><td>15.5.28</td><td>Server Components, API routes, middleware, and optimized SSR.</td></tr>
    <tr><td><strong>UI Runtime</strong></td><td>React &amp; React DOM</td><td>19.0.0</td><td>Concurrent UI rendering, client-side interactive forms.</td></tr>
    <tr><td><strong>Type System</strong></td><td>TypeScript</td><td>5.6.2</td><td>Strict compile-time type verification across the entire repository.</td></tr>
    <tr><td><strong>Styling</strong></td><td>Tailwind CSS</td><td>3.4.13</td><td>Utility-first responsive design, custom FranceGo gold palette.</td></tr>
    <tr><td><strong>Icons</strong></td><td>Lucide React</td><td>0.446.0</td><td>Lightweight SVG iconography for vehicles, features, and UI.</td></tr>
    <tr><td><strong>ORM</strong></td><td>Prisma Client</td><td>5.20.0</td><td>Type-safe query builder, relation management, connection pooling.</td></tr>
    <tr><td><strong>Database</strong></td><td>PostgreSQL Native</td><td>16.x</td><td>Relational persistent storage on local loopback (<code>127.0.0.1:5432</code>).</td></tr>
    <tr><td><strong>Email Engine</strong></td><td>Nodemailer</td><td>10.1.4</td><td>SMTP transport relay supporting STARTTLS and SSL.</td></tr>
    <tr><td><strong>Validation</strong></td><td>Zod</td><td>4.6.6</td><td>Runtime request payload and partner API schema validation.</td></tr>
    <tr><td><strong>State Management</strong></td><td>Zustand</td><td>4.5.5</td><td>Lightweight client-side booking wizard session store.</td></tr>
    <tr><td><strong>Process Manager</strong></td><td>PM2</td><td>Latest</td><td>Process clustering, auto-restart on crashes, zero-downtime reloads.</td></tr>
    <tr><td><strong>Web Server</strong></td><td>Nginx</td><td>1.18+</td><td>Reverse proxy, TLS termination, SSL caching, HTTP/2 multiplexing.</td></tr>
</table>

<h2>Vehicle Fleet Classifications</h2>
<p>FranceGo maintains four standard vehicle tiers configured across the platform:</p>

<table>
    <tr><th>Tier Identifier</th><th>Display Name</th><th>Max Pax</th><th>Max Bags</th><th>Representative Fleet Models</th></tr>
    <tr><td><code>SEDAN</code></td><td>Berline Sedan</td><td>3</td><td>3</td><td>Mercedes-Benz E-Class, Peugeot 508, VW Passat</td></tr>
    <tr><td><code>ECONOMY_VAN</code></td><td>Economy Minivan</td><td>8</td><td>8</td><td>Mercedes-Benz Vito, Renault Trafic, VW Caravelle</td></tr>
    <tr><td><code>BUSINESS_VAN</code></td><td>VIP Business Van</td><td>7</td><td>7</td><td>Mercedes-Benz V-Class Luxury Chauffeur Edition</td></tr>
    <tr><td><code>MINIBUS</code></td><td>Executive Minibus</td><td>16</td><td>16</td><td>Mercedes-Benz Sprinter Executive (Group Travel)</td></tr>
</table>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 3. CUSTOMER JOURNEY & PUBLIC FRONT-END MODULES                            -->
<!-- ========================================================================= -->
<h1>3. Customer Experience &amp; Public Front-End Modules</h1>

<h2>1. Homepage (<code>/</code>)</h2>
<p>The homepage is engineered for maximum conversion, fast Core Web Vitals (LCP &lt; 1.2s), and clear visual hierarchy. It includes:</p>
<ul>
    <li><strong>Dynamic Hero Slider:</strong> Automated image slider managed dynamically from the admin panel with customizable transition intervals and promotional badges.</li>
    <li><strong>Interactive Booking Engine:</strong> Compact 4-step reservation wizard (Route Selection, Schedule, Vehicle Tier, Passenger Details).</li>
    <li><strong>Trust &amp; Review Proof:</strong> Verified TripAdvisor badges, Google Reviews stars, and real passenger feedback.</li>
    <li><strong>Fleet Showcase:</strong> Visual specifications of Sedan, Economy Van, Business Van, and Minibus with capacity badges and transparent starting rates.</li>
</ul>

<h2>2. Dedicated Booking Portal (<code>/book</code>)</h2>
<p>The full-page reservation client (<code>FullPageBookingClient.tsx</code>) provides a distraction-free booking workflow:</p>
<ul>
    <li><strong>Step 1 — Trip Specs:</strong> Interactive pickup and dropoff selectors, live distance calculation via Google Places Autocomplete, pickup date and time pickers.</li>
    <li><strong>Step 2 — Fleet Selection:</strong> Real-time price calculation across all four vehicle classes with instant round-trip doubling logic.</li>
    <li><strong>Step 3 — Add-Ons &amp; Extras:</strong> Optional amenities (Champagne, Baby/Booster seats, luggage trailer) dynamically calculated and itemized.</li>
    <li><strong>Step 4 — Passenger &amp; Flight Details:</strong> Lead passenger contact, international phone country selector, flight/train number for live radar tracking.</li>
    <li><strong>Step 5 — Instant Confirmation:</strong> Issues unique reference code (e.g. <code>FGO-49UJ</code>), triggers dual email dispatch, and provides printable receipt.</li>
</ul>

<h2>3. Curated Tour Catalog &amp; Rates (<code>/our-rates</code> &amp; <code>/tours/[slug]</code>)</h2>
<ul>
    <li><strong>Fixed Airport Rates Table:</strong> Transparent pricing grid covering CDG, Orly, Beauvais, Disneyland, and Paris Train Stations.</li>
    <li><strong>Hourly Sightseeing Calculator:</strong> Interactive hourly tour estimator (€65/h Sedan, €80/h Van) for Versailles, Giverny, Champagne, and Normandy.</li>
    <li><strong>Curated Tour Detail Pages:</strong> Dedicated dynamic landing pages with full itinerary details, inclusions, vehicle rates, and embedded booking widgets.</li>
</ul>

<h2>4. Customer Reviews Portal (<code>/reviews</code>)</h2>
<p>Allows verified passengers to submit feedback, ratings (1 to 5 stars), and upload driver photos. Reviews enter a moderation queue in the admin panel prior to public display.</p>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 4. INTELLIGENT PRICING & AUTO-RATE CALCULATION ENGINE                      -->
<!-- ========================================================================= -->
<h1>4. Intelligent Pricing &amp; Dynamic Auto-Rate Calculation Engine</h1>

<p>FranceGo operates an intelligent dual-priority pricing engine configured via the Admin Back-Office (<code>/ffs-portal-sec-99x/settings</code>). It ensures zero pricing ambiguity, competitive fixed rates on popular corridors, and guaranteed profitability on arbitrary custom journeys.</p>

<h2>Pricing Evaluation Hierarchy</h2>

<div class="step-card">
    <div class="step-header"><span class="step-pill">PRIORITY 1</span> Fixed Route Fares ("Area A ↔ Area B = Locked Price")</div>
    <p>If the passenger's journey matches any active fixed route configured in <code>Admin → Route Fares &amp; SEO</code>, the fixed price immediately locks in (e.g. CDG ↔ Paris €65 Sedan, CDG ↔ Disneyland €70 Sedan), completely ignoring traffic delays or exact street kilometers.</p>
    <ul>
        <li><strong>Bidirectional:</strong> Operates automatically in both directions (Origin → Destination and Destination → Origin).</li>
        <li><strong>Smart Zone Matching (<code>zoneResolver.ts</code>):</strong> Even when a passenger inputs a specific street address via Google Maps (e.g. <em>"Hôtel Le Meurice, 228 Rue de Rivoli, 75001 Paris"</em> → <em>"CDG Terminal 2E"</em>), the zone resolver detects that 75001 is inside Paris City (<code>PAR</code>) and locks the fixed €65 CDG ↔ PAR rate.</li>
    </ul>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">PRIORITY 2</span> Dynamic Road Distance Auto-Rate + Guaranteed Minimum Floor</div>
    <p>Executed whenever the journey does not match a pre-configured fixed corridor (e.g. Paris → Orléans, custom hotel-to-hotel within suburbia, or inter-city trips).</p>
    <p><strong>1. Formula:</strong></p>
    <pre>Distance Fare = Base Booking Fee + (Driving Distance in km × Rate per km)</pre>
    <p><strong>2. Floor Protection (Minimum Value Rule):</strong></p>
    <pre>Final Fare = MAX( Distance Fare, Minimum Floor Fare )</pre>
    <p>If the calculated distance fare is lower than the configured vehicle floor, the customer is automatically charged the minimum floor price.</p>
</div>

<h2>Default Auto-Rate Configuration Matrix</h2>
<table>
    <tr>
        <th>Vehicle Class</th>
        <th>Default Min. Floor<br><small>(Outside Paris)</small></th>
        <th>Default Per-KM Rate</th>
        <th>Base Fee</th>
        <th>Effective Paris Intra-Muros Floor</th>
        <th>Rule Logic &amp; Enforcement</th>
    </tr>
    <tr>
        <td><code>SEDAN</code></td>
        <td><strong>€60.00</strong></td>
        <td><strong>€2.20 / km</strong></td>
        <td>€0.00</td>
        <td><strong>€65.00</strong></td>
        <td>MAX(€60 floor, €65 Paris min) = <strong>€65</strong></td>
    </tr>
    <tr>
        <td><code>ECONOMY_VAN</code></td>
        <td><strong>€80.00</strong></td>
        <td><strong>€2.90 / km</strong></td>
        <td>€0.00</td>
        <td><strong>€81.00</strong></td>
        <td>MAX(€80 floor, round(€65 × 1.25)) = <strong>€81</strong></td>
    </tr>
    <tr>
        <td><code>BUSINESS_VAN</code></td>
        <td><strong>€110.00</strong></td>
        <td><strong>€3.80 / km</strong></td>
        <td>€0.00</td>
        <td><strong>€110.00</strong></td>
        <td>MAX(€110 floor, round(€65 × 1.65 = €107)) = <strong>€110</strong> (Floor Protected)</td>
    </tr>
    <tr>
        <td><code>MINIBUS</code></td>
        <td><strong>€160.00</strong></td>
        <td><strong>€5.00 / km</strong></td>
        <td>€0.00</td>
        <td><strong>€160.00</strong></td>
        <td>MAX(€160 floor, round(€65 × 2.30 = €150)) = <strong>€160</strong> (Floor Protected)</td>
    </tr>
</table>

<div class="callout callout-info">
    <div class="callout-title">Floor Protection &amp; Integer Rounding Guarantee:</div>
    <ul>
        <li><strong>Whole-Euro Fares:</strong> The pricing engine applies <code>Math.round()</code> on all rate calculations. Fractions of a cent (e.g. €81.25, €107.25, €149.50) are never charged to clients.</li>
        <li><strong>Dual-Floor Safety Net:</strong> The final fare is computed as <code>MAX( Vehicle Minimum Floor, Paris Intra-Muros Multiplier )</code>. Even though €65 × 1.65 evaluates to €107 for Business Van, the system enforces the €110 vehicle floor so executive chauffeur services are never discounted below minimum margins.</li>
        <li><strong>High Season Scaling:</strong> If an admin adjusts the Paris Intra-Muros base setting to €75 or higher in the Admin Settings, the multipliers scale all vehicles dynamically (Sedan €75, Economy Van €94, Business Van €124, Minibus €173).</li>
    </ul>
</div>

<h2>Special Rate Rules</h2>
<ul>
    <li><strong>Paris Intra-Muros Rule (<code>PAR → PAR</code>):</strong> When both pickup and dropoff are within the 20 arrondissements of Paris, the system enforces a separate Paris Minimum Floor (<code>PARIS_INTRAMUROS_MIN_FARE</code>, default €65) so short inner-city trips are never sold below chauffeur operational costs.</li>
    <li><strong>Round-Trip Multiplier:</strong> Exact 2× one-way vehicle fare + 2× selected paid add-ons.</li>
    <li><strong>Hourly Chauffeur Sightseeing:</strong> €65/h Sedan, €80/h Economy Van, €110/h Business Van, €150/h Minibus with unlimited stops and chauffeur-guide service included.</li>
</ul>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 5. CONFIGURABLE BOOKING ADD-ONS & EXTRAS ENGINE                           -->
<!-- ========================================================================= -->
<h1>5. Configurable Booking Add-Ons &amp; Extras Engine</h1>

<p>FranceGo allows operations teams to configure and price optional passenger amenities dynamically via the Admin Back-Office (<code>/ffs-portal-sec-99x/settings</code>). The add-on configuration is persisted as a structured JSON array inside the <code>SystemSetting</code> database table under key <code>BOOKING_ADDONS</code>.</p>

<h2>Default Add-on Matrix</h2>
<table>
    <tr><th>Identifier (<code>id</code>)</th><th>Title &amp; Amenity</th><th>Price (EUR)</th><th>Billing Mode</th><th>Description</th></tr>
    <tr><td><code>addon_champagne</code></td><td>Chilled Champagne Bottle</td><td><strong>€45.00</strong></td><td>Per Trip (×2 Round-Trip)</td><td>Premium French Champagne served cold in vehicle flutes.</td></tr>
    <tr><td><code>addon_child_safety</code></td><td>Extra Child Safety Seats</td><td><strong>€0.00</strong> (FREE)</td><td>Complimentary</td><td>First 2 baby/booster seats free; extras tracked for dispatch.</td></tr>
    <tr><td><code>addon_luggage_trailer</code></td><td>Enclosed Luggage Trailer</td><td><strong>€35.00</strong></td><td>Per Trip (×2 Round-Trip)</td><td>Extra capacity for oversized bags, skis, or golf clubs.</td></tr>
    <tr><td><code>addon_vip_meet</code></td><td>VIP Terminal Meet &amp; Greet</td><td><strong>€25.00</strong></td><td>Per Trip (×2 Round-Trip)</td><td>Chauffeur meets inside arrival gate with personalized name board.</td></tr>
    <tr><td><code>addon_priority_dispatch</code></td><td>Express Chauffeur Dispatch</td><td><strong>€20.00</strong></td><td>Per Trip (×2 Round-Trip)</td><td>Priority vehicle allocation for urgent airport pickups.</td></tr>
</table>

<h2>Add-on Processing Engine (<code>src/lib/actions/bookings.ts</code>)</h2>
<p>When a customer completes a reservation, add-ons are re-verified strictly server-side to prevent client-side price tampering:</p>
<pre>
// Server-Side Total Fare Calculation
const availableAddons = await getBookingAddons();
const selectedAddonObjects = availableAddons.filter((a) =>
  (validated.selectedAddonIds || []).includes(a.id)
);

const addonsOneWayTotal = calculateAddonsTotal(validated.selectedAddonIds || [], availableAddons);
const addonsFinalTotal = validated.isReturn ? addonsOneWayTotal * 2 : addonsOneWayTotal;

const finalTotalFareEur =
  (validated.isReturn ? calculatedOneWayFare * 2 : calculatedOneWayFare) + addonsFinalTotal;
</pre>

<h2>Consolidated Chauffeur Dispatch Formatting</h2>
<p>Selected add-ons are automatically consolidated and prepended to the chauffeur's dispatch notes:</p>
<pre>
[SELECTED ADD-ONS &amp; EXTRAS]
• Chilled Champagne Bottle (+€45.00)
• VIP Terminal Meet &amp; Greet (+€25.00)

[CUSTOMER NOTES]
Flight arriving from New York JFK Terminal 2E. 2 adults, 1 child.
</pre>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 6. B2B PARTNER REST API REFERENCE & INTEGRATION GUIDE                     -->
<!-- ========================================================================= -->
<h1>6. B2B Partner REST API Reference &amp; Integration Guide</h1>

<p>FranceGo provides a secure, enterprise B2B API gateway enabling second-party partner websites, travel agencies, and affiliate portals to transmit transfer bookings directly into the database and back-office admin suite.</p>

<table>
    <tr><th>API Service</th><th>Integration Purpose</th><th>Status</th><th>Auth Method</th></tr>
    <tr><td><strong>B2B Partner API</strong></td><td>Live route/pricing catalog, reservation transmission &amp; status tracking</td><td><span class="badge badge-green">LIVE</span></td><td>API Key (<code>X-API-Key</code> or <code>Bearer</code>)</td></tr>
    <tr><td><strong>TripAdvisor Content API</strong></td><td>Live customer reviews &amp; official rating badge (e.g., 4.9/5.0 score)</td><td><span class="badge badge-blue">SUPPORTED</span></td><td>API Key (<code>TRIPADVISOR_API_KEY</code>)</td></tr>
    <tr><td><strong>Google Places API</strong></td><td>Google business profile ratings &amp; reviews sync</td><td><span class="badge badge-blue">SUPPORTED</span></td><td>API Key (<code>GOOGLE_PLACES_API_KEY</code>)</td></tr>
    <tr><td><strong>Transactional Email API</strong></td><td>Passenger HTML receipts &amp; Admin WhatsApp dispatch alerts</td><td><span class="badge badge-green">LIVE</span></td><td>SMTP / App Password (Nodemailer)</td></tr>
    <tr><td><strong>Internal Reviews Endpoint</strong></td><td>Unified ratings payload (<code>/api/reviews/external</code>)</td><td><span class="badge badge-green">LIVE</span></td><td>Public REST (1-hr ISR Cache)</td></tr>
    <tr><td><strong>Contact Inquiry API</strong></td><td>Customer contact submissions (<code>/api/contact</code>) &amp; Admin CRM</td><td><span class="badge badge-green">LIVE</span></td><td>Public POST / Admin Session Cookie</td></tr>
</table>

<div class="callout callout-gold">
    <div class="callout-title">Live Admin Panel Sync Architecture:</div>
    Whenever an administrator creates, edits, or updates locations (<code>/ffs-portal-sec-99x/locations</code>), categories, or route prices (<code>/ffs-portal-sec-99x/routes</code>) in the Admin Panel, those changes are immediately stored in Prisma (<code>db.location</code> and <code>db.route</code>). Both the Public Website Booking Engine and the Partner API read directly from this live database—no redeployment or code changes required.
</div>

<h2>Authentication Header</h2>
<p>All B2B Partner requests MUST include the secret <code>X-API-Key</code> header (validated using constant-time <code>crypto.timingSafeEqual</code> comparison):</p>
<pre>X-API-Key: ffs_partner_live_secret_key_2026</pre>
<p>Alternatively, standard HTTP Bearer token syntax is supported:</p>
<pre>Authorization: Bearer ffs_partner_live_secret_key_2026</pre>

<h2>Supported Location Codes</h2>
<table>
    <tr><th>Short Code</th><th>Location Name</th><th>Category</th></tr>
    <tr><td><code>CDG</code></td><td>Paris Charles de Gaulle Airport</td><td><code>AIRPORT</code></td></tr>
    <tr><td><code>ORY</code></td><td>Paris Orly Airport</td><td><code>AIRPORT</code></td></tr>
    <tr><td><code>BVA</code></td><td>Paris Beauvais Tillé Airport</td><td><code>AIRPORT</code></td></tr>
    <tr><td><code>DLP</code></td><td>Disneyland Paris Hotels &amp; Parks</td><td><code>AMUSEMENT_PARK</code></td></tr>
    <tr><td><code>AST</code></td><td>Parc Astérix Resort &amp; Theme Park</td><td><code>AMUSEMENT_PARK</code></td></tr>
    <tr><td><code>PAR</code></td><td>Paris City Center (All Arrondissements)</td><td><code>CITY_CENTER</code></td></tr>
    <tr><td><code>GDN</code></td><td>Gare du Nord &amp; Paris Train Stations</td><td><code>TRAIN_STATION</code></td></tr>
    <tr><td><code>VERS</code></td><td>Château de Versailles &amp; Hotels</td><td><code>PALACE</code></td></tr>
    <tr><td><code>GIV</code></td><td>Fondation Claude Monet Giverny &amp; Village</td><td><code>PALACE</code></td></tr>
    <tr><td><code>FON</code></td><td>Château de Fontainebleau &amp; Barbizon</td><td><code>PALACE</code></td></tr>
    <tr><td><code>CHA</code></td><td>Champagne Region &amp; Reims Cathedral</td><td><code>PALACE</code></td></tr>
    <tr><td><code>NOR</code></td><td>Normandy D-Day Beaches &amp; Caen</td><td><code>PALACE</code></td></tr>
    <tr><td><code>MSM</code></td><td>Mont Saint-Michel Abbey &amp; Bay</td><td><code>PALACE</code></td></tr>
    <tr><td><code>LOI</code></td><td>Loire Valley Châteaux &amp; Amboise</td><td><code>PALACE</code></td></tr>
</table>

<h2>Supported Vehicle Tiers</h2>
<table>
    <tr><th>Vehicle Tier Identifier</th><th>Display Label</th><th>Passenger Capacity</th><th>Luggage Capacity</th></tr>
    <tr><td><code>SEDAN</code></td><td>Berline Sedan</td><td>1–3 Passengers</td><td>3 Luggage Items</td></tr>
    <tr><td><code>ECONOMY_VAN</code></td><td>Economy Minivan</td><td>1–8 Passengers</td><td>8 Luggage Items</td></tr>
    <tr><td><code>BUSINESS_VAN</code></td><td>VIP Business Van</td><td>1–7 Passengers</td><td>7 Luggage Items</td></tr>
    <tr><td><code>MINIBUS</code></td><td>Executive Group Minibus</td><td>1–16 Passengers</td><td>16 Luggage Items</td></tr>
</table>

<div class="page-break"></div>

<h2>Endpoint 1: Fetch Live Locations, Routes &amp; Prices</h2>
<p><span class="badge badge-blue">GET</span> <code>/api/v1/partner/routes</code></p>
<p>Returns all active locations, categories, and routes with their live admin-configured prices directly from the database.</p>

<h3>Success Response (<code>200 OK</code>)</h3>
<pre>{{
  "success": true,
  "updatedAt": "2026-10-05T00:55:00.000Z",
  "categories": [
    {{ "key": "AIRPORT", "name": "Paris Airports", "sortOrder": 1 }},
    {{ "key": "AMUSEMENT_PARK", "name": "Euro Disney &amp; Theme Parks", "sortOrder": 2 }},
    {{ "key": "CITY_CENTER", "name": "Paris City &amp; Hotels", "sortOrder": 3 }},
    {{ "key": "TRAIN_STATION", "name": "Paris Train Stations", "sortOrder": 4 }},
    {{ "key": "PALACE", "name": "Excursions &amp; Historic Places", "sortOrder": 5 }}
  ],
  "locations": [
    {{
      "id": "clx...",
      "shortCode": "CDG",
      "name": "Paris Charles de Gaulle Airport",
      "category": "AIRPORT"
    }},
    {{
      "id": "clx...",
      "shortCode": "DLP",
      "name": "Disneyland Paris Hotels &amp; Parks",
      "category": "AMUSEMENT_PARK"
    }}
  ],
  "routes": [
    {{
      "id": "clx...",
      "slug": "cdg-to-disneyland-paris",
      "originCode": "CDG",
      "originName": "Paris Charles de Gaulle Airport",
      "destinationCode": "DLP",
      "destinationName": "Disneyland Paris Hotels &amp; Parks",
      "distanceKm": 45,
      "estDurationMinutes": 45,
      "pricingEur": {{
        "SEDAN": 70,
        "ECONOMY_VAN": 90,
        "BUSINESS_VAN": 120,
        "MINIBUS": 180
      }}
    }}
  ]
}}</pre>

<h2>Endpoint 2: Create Partner Booking</h2>
<p><span class="badge badge-green">POST</span> <code>/api/v1/partner/bookings</code></p>
<p>Creates a new transfer reservation in the database and dispatches confirmation receipts to both the passenger and the admin dispatch team.</p>

<h3>Request Payload Schema</h3>
<pre>{{
  "originCode": "CDG",
  "destinationCode": "DLP",
  "pickupAddress": "CDG Terminal 2F Arrival Gate",
  "dropoffAddress": "Disneyland Sequoia Lodge Hotel",
  "pickupDateTime": "2026-09-10T14:30:00Z",
  "returnDateTime": null,
  "vehicleTier": "ECONOMY_VAN",
  "passengers": 4,
  "luggageCount": 4,
  "babySeats": 1,
  "boosterSeats": 0,
  "flightNumber": "AF1234",
  "customerName": "Robert Brown",
  "customerEmail": "robert@partner-agency.com",
  "customerPhone": "+33612345678",
  "notes": "VIP Meet &amp; Greet required",
  "partnerReference": "PARTNER-REF-9921"
}}</pre>

<h3>Success Response (<code>201 Created</code>)</h3>
<pre>{{
  "success": true,
  "message": "Partner booking created and confirmation emails dispatched.",
  "bookingRef": "FGO-B2B-894102",
  "status": "PENDING",
  "totalFareEur": 90,
  "partnerReference": "PARTNER-REF-9921",
  "route": "Paris Charles de Gaulle Airport (CDG) → Disneyland Paris Hotels &amp; Parks (DLP)",
  "pickupDateTime": "2026-09-10T14:30:00.000Z",
  "adminPanelUrl": "/ffs-portal-sec-99x/bookings"
}}</pre>

<div class="page-break"></div>

<h2>Endpoint 3: Get Booking Status</h2>
<p><span class="badge badge-blue">GET</span> <code>/api/v1/partner/bookings/[bookingRef]</code></p>
<p>Polls live reservation status (<code>PENDING</code>, <code>CONFIRMED</code>, <code>DISPATCHED</code>, <code>COMPLETED</code>, <code>CANCELLED</code>) from the database.</p>

<h3>Success Response (<code>200 OK</code>)</h3>
<pre>{{
  "success": true,
  "bookingRef": "FGO-B2B-894102",
  "status": "PENDING",
  "customerName": "Robert Brown",
  "customerEmail": "robert@partner-agency.com",
  "customerPhone": "+33612345678",
  "origin": {{
    "name": "Paris Charles de Gaulle Airport",
    "shortCode": "CDG"
  }},
  "destination": {{
    "name": "Disneyland Paris Hotels &amp; Parks",
    "shortCode": "DLP"
  }},
  "pickupAddress": "CDG Terminal 2F Arrival Gate",
  "dropoffAddress": "Disneyland Sequoia Lodge Hotel",
  "pickupDateTime": "2026-09-10T14:30:00.000Z",
  "vehicleTier": "ECONOMY_VAN",
  "passengers": 4,
  "totalFareEur": 90,
  "flightOrTrainNumber": "AF1234",
  "notes": "[B2B Partner Booking | Ref: PARTNER-REF-9921] VIP Meet &amp; Greet required",
  "createdAt": "2026-09-06T17:12:30.000Z",
  "updatedAt": "2026-09-06T17:12:30.000Z"
}}</pre>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 7. EXTERNAL APIS, INTERNAL WEB SERVICES & CODE EXAMPLES                   -->
<!-- ========================================================================= -->
<h1>7. External Third-Party APIs &amp; Internal REST Services</h1>

<h2>A. External Third-Party APIs</h2>
<ul>
    <li><strong>TripAdvisor Content API:</strong> Endpoint <code>https://api.content.tripadvisor.com/api/v1/location/{{locationId}}/details</code>. Dynamically pulls live location rating score, total review count, and official web link (cached for 1 hour via Next.js <code>revalidate: 3600</code>). Configured via <code>TRIPADVISOR_API_KEY</code> and <code>TRIPADVISOR_LOCATION_ID</code>.</li>
    <li><strong>Google Places API:</strong> Endpoint <code>https://maps.googleapis.com/maps/api/place/details/json</code>. Synchronizes Google business ratings and reviews. Configured via <code>GOOGLE_PLACES_API_KEY</code>.</li>
    <li><strong>Transactional Mail SMTP API:</strong> Dispatches dual HTML email receipts (Passenger Voucher &amp; Admin Dispatch Alert). Sanitized via <code>escapeHtml()</code>. If unconfigured, bookings still complete safely.</li>
</ul>

<h2>B. Internal REST Endpoints Directory</h2>
<table>
    <tr><th>Path</th><th>Method</th><th>Access</th><th>Functionality</th></tr>
    <tr><td><code>/api/reviews/external</code></td><td><span class="badge badge-blue">GET</span></td><td>Public</td><td>Returns unified live ratings and review counts from TripAdvisor/Google.</td></tr>
    <tr><td><code>/api/contact</code></td><td><span class="badge badge-green">POST</span></td><td>Public</td><td>Submits customer inquiries (rate-limited to 5/hr per IP).</td></tr>
    <tr><td><code>/api/contact</code></td><td><span class="badge badge-blue">GET</span></td><td>Admin Only</td><td>Lists all contact inquiries ordered by <code>createdAt DESC</code>.</td></tr>
    <tr><td><code>/api/contact/[id]</code></td><td><span class="badge badge-gold">PATCH</span> / <span class="badge badge-red">DELETE</span></td><td>Admin Only</td><td>Updates inquiry status (UNREAD, READ, REPLIED) or permanently removes record.</td></tr>
    <tr><td><code>/api/maps/autocomplete</code></td><td><span class="badge badge-green">POST</span></td><td>Public</td><td>Proxies Google Places API with France bounding (<code>country:fr</code>).</td></tr>
    <tr><td><code>/api/maps/distance</code></td><td><span class="badge badge-green">POST</span></td><td>Public</td><td>Smart Zone Matching, Google Routes distance compute, and floor pricing application.</td></tr>
    <tr><td><code>/api/reviews/upload</code></td><td><span class="badge badge-green">POST</span></td><td>Public</td><td>Accepts passenger review photo uploads (JPEG/PNG/WebP, &lt; 5MB).</td></tr>
    <tr><td><code>/uploads/[folder]/[filename]</code></td><td><span class="badge badge-blue">GET</span></td><td>Public</td><td>High-performance static file delivery with HTTP 304 disk caching.</td></tr>
</table>

<h2>C. Code Integration Examples</h2>

<h3>1. Partner Website (TypeScript / JavaScript POST)</h3>
<pre>
async function createPartnerBooking() {{
  const payload = {{
    originCode: "CDG",
    destinationCode: "DLP",
    pickupAddress: "CDG Terminal 2F Arrivals",
    dropoffAddress: "Disneyland Sequoia Lodge Hotel",
    pickupDateTime: "2026-11-25T14:30:00Z",
    vehicleTier: "BUSINESS_VAN",
    passengers: 5,
    luggageCount: 5,
    babySeats: 1,
    boosterSeats: 0,
    flightNumber: "AF1234",
    customerName: "Alice Walker",
    customerEmail: "alice@partnercompany.com",
    customerPhone: "+33699887766",
    notes: "Please bring 1 rear-facing infant seat",
    partnerReference: "PARTNER-1029"
  }};

  const response = await fetch("https://francegotransfers.io/api/v1/partner/bookings", {{
    method: "POST",
    headers: {{
      "Content-Type": "application/json",
      "X-API-Key": "ffs_partner_live_secret_key_2026"
    }},
    body: JSON.stringify(payload)
  }});

  const result = await response.json();
  console.log("Partner Booking Reference:", result.bookingRef);
}}
</pre>

<h3>2. Status Polling (TypeScript / JavaScript GET)</h3>
<pre>
async function getPartnerBookingStatus(bookingRef: string) {{
  const response = await fetch(
    `https://francegotransfers.io/api/v1/partner/bookings/${{encodeURIComponent(bookingRef)}}`,
    {{
      method: "GET",
      headers: {{
        "X-API-Key": "ffs_partner_live_secret_key_2026"
      }}
    }}
  );

  const statusData = await response.json();
  console.log("Current Reservation Status:", statusData.status);
  return statusData;
}}
</pre>

<h3>3. cURL Quick Test Command</h3>
<pre>
curl -X POST https://francegotransfers.io/api/v1/partner/bookings \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ffs_partner_live_secret_key_2026" \\
  -d '{{
    "originCode": "CDG",
    "destinationCode": "DLP",
    "pickupAddress": "CDG Terminal 2E",
    "dropoffAddress": "Disney Hotel New York",
    "pickupDateTime": "2026-11-25T14:30:00Z",
    "vehicleTier": "SEDAN",
    "passengers": 2,
    "luggageCount": 2,
    "customerName": "Jean Dupont",
    "customerEmail": "jean@example.com",
    "customerPhone": "+33612345678",
    "partnerReference": "TEST-001"
  }}'
</pre>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 8. BACK-OFFICE ADMINISTRATION SUITE                                       -->
<!-- ========================================================================= -->
<h1>8. Back-Office Administration Suite (<code>/ffs-portal-sec-99x</code>)</h1>

<p>The FranceGo Back-Office provides administrative control over all bookings, routes, pricing, SEO, platform integrations, and email dispatch.</p>

<h2>Security &amp; Session Inactivity Enforcement</h2>
<div class="callout callout-green">
    <div class="callout-title">20-Minute Automatic Idle Timeout</div>
    To protect client reservations and administrative functions, the back-office monitors user activity (mouse movement, keypresses, clicks, scroll events). If no activity occurs for 19 minutes, a prominent warning popup appears with a 60-second countdown. At 20 minutes of continuous inactivity, the session cookie is invalidated and the admin is redirected to the login screen.
</div>

<h2>Administrative Modules Overview</h2>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 1</span> Dashboard (<code>/ffs-portal-sec-99x</code>)</div>
    <p>Operational control center displaying live system KPIs: Total Bookings, Pending Action Count, Confirmed Transfers, Total Fleet Revenue, and Quick-Action links for route and pricing management.</p>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 2</span> Reservations Manager (<code>/ffs-portal-sec-99x/bookings</code>)</div>
    <p>Full reservation lifecycle management:</p>
    <ul>
        <li><strong>Live Search &amp; Filter:</strong> Filter by status (<code>PENDING</code>, <code>CONFIRMED</code>, <code>COMPLETED</code>, <code>CANCELLED</code>) and search by reference, passenger name, or email.</li>
        <li><strong>One-Click WhatsApp Dispatch:</strong> Generates a pre-formatted WhatsApp message containing full pickup instructions, customer phone, flight tracking, and cash fare to collect.</li>
        <li><strong>CSV Export:</strong> Exports filtered reservation sets for accounting and chauffeur payroll.</li>
    </ul>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 3</span> Messages &amp; Inquiries (<code>/ffs-portal-sec-99x/messages</code>)</div>
    <p>Customer contact form inbox. Displays inquiry date, sender details, subject, and message text, with direct mailto reply triggers and inquiry archiving.</p>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 4</span> Route Fares &amp; SEO Editor (<code>/ffs-portal-sec-99x/routes</code>)</div>
    <p>Comprehensive pricing and SEO content management for all 25 transfer corridors:</p>
    <ul>
        <li><strong>Vehicle Pricing:</strong> Independent pricing controls for Sedan, Economy Van, Business Van, and Minibus.</li>
        <li><strong>SEO Meta Controls:</strong> Direct editing of <code>h1Heading</code>, <code>metaTitle</code>, <code>metaDescription</code>, and rich <code>overviewText</code>.</li>
        <li><strong>Image Customizer:</strong> Direct image upload to replace route showcase photography.</li>
    </ul>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 5</span> Location Hubs (<code>/ffs-portal-sec-99x/locations</code>)</div>
    <p>Manages all 14 geographic hubs across 5 categories (Airports, Theme Parks, City Centers, Train Stations, Palaces). Controls <code>shortCode</code> mappings (CDG, ORY, BVA, DLP, PAR, VERS) for fast zone resolution.</p>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 6</span> Customer Reviews Moderation (<code>/ffs-portal-sec-99x/reviews</code>)</div>
    <p>Moderation interface for public customer reviews. Admins can verify uploaded passenger photos, toggle featured badges, approve submissions, or delete fraudulent reviews.</p>
</div>

<div class="step-card">
    <div class="step-header"><span class="step-pill">TAB 7</span> API Keys &amp; System Settings (<code>/ffs-portal-sec-99x/settings</code>)</div>
    <p>Enterprise integrations and runtime platform controls:</p>
    <ul>
        <li><strong>Google Maps Platform:</strong> API Key, Place ID, and interactive live connection tester.</li>
        <li><strong>TripAdvisor Reviews API:</strong> API Key, Location ID auto-extractor from URL, and location search tool.</li>
        <li><strong>B2B Partner API Gateway:</strong> Key regenerator (<code>ffs_live_...</code>) and gateway enable toggle.</li>
        <li><strong>Auto-Rate Distance Engine:</strong> Minimum floors, per-km rates, base fee, Paris minimum, and live route simulator.</li>
        <li><strong>Booking Add-ons &amp; Extras:</strong> Add, edit, price, and activate optional amenities.</li>
        <li><strong>Homepage Hero Slideshow:</strong> Upload slides, rearrange display order, and configure slide interval seconds.</li>
        <li><strong>Transactional SMTP Email:</strong> Host, port, SSL/TLS, credentials, dispatch email, and live test email sender.</li>
    </ul>
</div>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 9. RELATIONAL DATABASE SCHEMA & DATA DICTIONARY                           -->
<!-- ========================================================================= -->
<h1>9. Relational Database Schema &amp; Data Dictionary (PostgreSQL 16)</h1>

<p>The platform runs on native PostgreSQL 16 managed via Prisma ORM. Below is the complete relational data dictionary corresponding to <code>prisma/postgres_schema.sql</code>.</p>

<h2>Table 1: LocationCategory</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique category identifier.</td></tr>
    <tr><td><code>key</code></td><td>TEXT</td><td>UNIQUE, NOT NULL</td><td>Programmatic key (e.g. <code>AIRPORT</code>, <code>CITY_CENTER</code>).</td></tr>
    <tr><td><code>name</code></td><td>TEXT</td><td>NOT NULL</td><td>Display label (e.g. "Paris Airports").</td></tr>
    <tr><td><code>sortOrder</code></td><td>INTEGER</td><td>DEFAULT 0</td><td>Display order in navigation dropdowns.</td></tr>
</table>

<h2>Table 2: Location</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique location identifier.</td></tr>
    <tr><td><code>shortCode</code></td><td>TEXT</td><td>UNIQUE, NOT NULL</td><td>3-4 character code (e.g. <code>CDG</code>, <code>DLP</code>, <code>PAR</code>).</td></tr>
    <tr><td><code>name</code></td><td>TEXT</td><td>NOT NULL</td><td>Full name (e.g. "Paris Charles de Gaulle Airport").</td></tr>
    <tr><td><code>category</code></td><td>TEXT</td><td>DEFAULT 'AIRPORT'</td><td>Category classification key.</td></tr>
</table>

<h2>Table 3: Route</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique route record ID.</td></tr>
    <tr><td><code>slug</code></td><td>TEXT</td><td>UNIQUE, NOT NULL</td><td>URL route slug (e.g. <code>cdg-to-disneyland-paris</code>).</td></tr>
    <tr><td><code>isActive</code></td><td>BOOLEAN</td><td>DEFAULT true</td><td>Availability toggle for public booking.</td></tr>
    <tr><td><code>isFeatured</code></td><td>BOOLEAN</td><td>DEFAULT false</td><td>Flag to display on homepage popular routes.</td></tr>
    <tr><td><code>originId</code></td><td>TEXT</td><td>FOREIGN KEY → Location(id)</td><td>Route starting hub.</td></tr>
    <tr><td><code>destinationId</code></td><td>TEXT</td><td>FOREIGN KEY → Location(id)</td><td>Route arrival hub.</td></tr>
    <tr><td><code>distanceKm</code></td><td>DOUBLE PRECISION</td><td>NOT NULL</td><td>Standard corridor driving distance.</td></tr>
    <tr><td><code>estDurationMinutes</code></td><td>INTEGER</td><td>NOT NULL</td><td>Estimated trip duration in minutes.</td></tr>
    <tr><td><code>sedanPriceEur</code></td><td>DOUBLE PRECISION</td><td>NOT NULL</td><td>Fixed fare for Berline Sedan (1-3 Pax).</td></tr>
    <tr><td><code>economyVanPriceEur</code></td><td>DOUBLE PRECISION</td><td>NOT NULL</td><td>Fixed fare for Economy Minivan (1-8 Pax).</td></tr>
    <tr><td><code>businessVanPriceEur</code></td><td>DOUBLE PRECISION</td><td>NOT NULL</td><td>Fixed fare for VIP Business Van (1-7 Pax).</td></tr>
    <tr><td><code>minibusPriceEur</code></td><td>DOUBLE PRECISION</td><td>DEFAULT 180</td><td>Fixed fare for Executive Minibus (1-16 Pax).</td></tr>
    <tr><td><code>imageUrl</code></td><td>TEXT</td><td>NULLABLE</td><td>Custom route showcase hero photography URL.</td></tr>
    <tr><td><code>h1Heading</code></td><td>TEXT</td><td>NOT NULL</td><td>SEO H1 page heading.</td></tr>
    <tr><td><code>metaTitle</code></td><td>TEXT</td><td>NOT NULL</td><td>SEO HTML page title tag.</td></tr>
    <tr><td><code>metaDescription</code></td><td>TEXT</td><td>NOT NULL</td><td>Search engine snippet description.</td></tr>
    <tr><td><code>overviewText</code></td><td>TEXT</td><td>NOT NULL</td><td>Route travel advice and location briefing.</td></tr>
    <tr><td><code>faqs</code></td><td>TEXT</td><td>DEFAULT '[]'</td><td>JSON array of frequently asked route questions.</td></tr>
</table>

<div class="page-break"></div>

<h2>Table 4: Booking</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique database ID.</td></tr>
    <tr><td><code>bookingRef</code></td><td>TEXT</td><td>UNIQUE, NOT NULL</td><td>Human-readable reservation code (e.g. <code>FGO-49UJ</code>).</td></tr>
    <tr><td><code>status</code></td><td>TEXT</td><td>DEFAULT 'PENDING'</td><td>Status: <code>PENDING</code>, <code>CONFIRMED</code>, <code>COMPLETED</code>, <code>CANCELLED</code>.</td></tr>
    <tr><td><code>originId</code></td><td>TEXT</td><td>FOREIGN KEY → Location(id)</td><td>Starting hub (null for custom address).</td></tr>
    <tr><td><code>destinationId</code></td><td>TEXT</td><td>FOREIGN KEY → Location(id)</td><td>Destination hub (null for custom address).</td></tr>
    <tr><td><code>pickupAddress</code></td><td>TEXT</td><td>NOT NULL</td><td>Full street or airport terminal pickup address.</td></tr>
    <tr><td><code>dropoffAddress</code></td><td>TEXT</td><td>NOT NULL</td><td>Full hotel, park, or residence dropoff address.</td></tr>
    <tr><td><code>pickupDateTime</code></td><td>TIMESTAMP(3)</td><td>NOT NULL</td><td>Scheduled pickup date and time (UTC).</td></tr>
    <tr><td><code>returnDateTime</code></td><td>TIMESTAMP(3)</td><td>NULLABLE</td><td>Optional return date and time for round-trips.</td></tr>
    <tr><td><code>flightOrTrainNumber</code></td><td>TEXT</td><td>NULLABLE</td><td>Arrival flight or train code for live tracking.</td></tr>
    <tr><td><code>vehicleTier</code></td><td>TEXT</td><td>NOT NULL</td><td><code>SEDAN</code>, <code>ECONOMY_VAN</code>, <code>BUSINESS_VAN</code>, <code>MINIBUS</code>.</td></tr>
    <tr><td><code>passengers</code></td><td>INTEGER</td><td>NOT NULL</td><td>Passenger head count.</td></tr>
    <tr><td><code>luggageCount</code></td><td>INTEGER</td><td>NOT NULL</td><td>Checked luggage bag count.</td></tr>
    <tr><td><code>babySeats</code></td><td>INTEGER</td><td>DEFAULT 0</td><td>Fitted infant car seats requested.</td></tr>
    <tr><td><code>boosterSeats</code></td><td>INTEGER</td><td>DEFAULT 0</td><td>Fitted booster child seats requested.</td></tr>
    <tr><td><code>totalFareEur</code></td><td>DOUBLE PRECISION</td><td>NOT NULL</td><td>Total fare to pay chauffeur (includes add-ons).</td></tr>
    <tr><td><code>customerName</code></td><td>TEXT</td><td>NOT NULL</td><td>Full lead passenger name.</td></tr>
    <tr><td><code>customerEmail</code></td><td>TEXT</td><td>NOT NULL</td><td>Passenger email address for HTML voucher.</td></tr>
    <tr><td><code>customerPhone</code></td><td>TEXT</td><td>NOT NULL</td><td>Passenger mobile phone with international code.</td></tr>
    <tr><td><code>notes</code></td><td>TEXT</td><td>NULLABLE</td><td>Consolidated customer notes and selected add-ons.</td></tr>
    <tr><td><code>createdAt</code></td><td>TIMESTAMP(3)</td><td>DEFAULT NOW()</td><td>Reservation creation timestamp.</td></tr>
</table>

<h2>Table 5: Review</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique review identifier.</td></tr>
    <tr><td><code>authorName</code></td><td>TEXT</td><td>NOT NULL</td><td>Passenger / family reviewer name.</td></tr>
    <tr><td><code>authorOrigin</code></td><td>TEXT</td><td>NOT NULL</td><td>Reviewer country / city (e.g. "London, UK").</td></tr>
    <tr><td><code>rating</code></td><td>INTEGER</td><td>DEFAULT 5</td><td>Star rating (1 to 5).</td></tr>
    <tr><td><code>title</code></td><td>TEXT</td><td>NOT NULL</td><td>Review headline.</td></tr>
    <tr><td><code>comment</code></td><td>TEXT</td><td>NOT NULL</td><td>Passenger review narrative text.</td></tr>
    <tr><td><code>routeTaken</code></td><td>TEXT</td><td>NOT NULL</td><td>Route description (e.g. "CDG → Disneyland").</td></tr>
    <tr><td><code>photoUrl</code></td><td>TEXT</td><td>NULLABLE</td><td>Uploaded customer trip photo.</td></tr>
    <tr><td><code>platform</code></td><td>TEXT</td><td>DEFAULT 'TripAdvisor'</td><td>Source: <code>TripAdvisor</code>, <code>Google</code>, <code>Direct</code>.</td></tr>
    <tr><td><code>isApproved</code></td><td>BOOLEAN</td><td>DEFAULT false</td><td>Moderation approval toggle.</td></tr>
    <tr><td><code>isFeatured</code></td><td>BOOLEAN</td><td>DEFAULT false</td><td>Featured on homepage review carousel.</td></tr>
</table>

<h2>Table 6: ContactSubmission</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique submission ID.</td></tr>
    <tr><td><code>name</code></td><td>TEXT</td><td>NOT NULL</td><td>Sender full name.</td></tr>
    <tr><td><code>email</code></td><td>TEXT</td><td>NOT NULL</td><td>Sender email address.</td></tr>
    <tr><td><code>phone</code></td><td>TEXT</td><td>NULLABLE</td><td>Contact telephone number.</td></tr>
    <tr><td><code>subject</code></td><td>TEXT</td><td>NOT NULL</td><td>Inquiry subject header.</td></tr>
    <tr><td><code>message</code></td><td>TEXT</td><td>NOT NULL</td><td>Message content.</td></tr>
    <tr><td><code>status</code></td><td>TEXT</td><td>DEFAULT 'UNREAD'</td><td><code>UNREAD</code>, <code>READ</code>, <code>ARCHIVED</code>.</td></tr>
</table>

<h2>Table 7: SystemSetting</h2>
<table>
    <tr><th>Column</th><th>Type</th><th>Constraints</th><th>Description</th></tr>
    <tr><td><code>id</code></td><td>TEXT</td><td>PRIMARY KEY</td><td>Unique record ID.</td></tr>
    <tr><td><code>key</code></td><td>TEXT</td><td>UNIQUE, NOT NULL</td><td>Setting identifier (e.g. <code>GOOGLE_MAPS_API_KEY</code>).</td></tr>
    <tr><td><code>value</code></td><td>TEXT</td><td>NOT NULL</td><td>Setting string or serialized JSON value.</td></tr>
    <tr><td><code>updatedAt</code></td><td>TIMESTAMP(3)</td><td>DEFAULT NOW()</td><td>Last modification timestamp.</td></tr>
</table>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 10. TRANSACTIONAL EMAIL & WHATSAPP CHAUFFEUR DISPATCH SYSTEM              -->
<!-- ========================================================================= -->
<h1>10. Transactional Email &amp; WhatsApp Chauffeur Dispatch System</h1>

<p>FranceGo incorporates automated dual email notifications and one-click WhatsApp chauffeur dispatch, ensuring immediate communication between passengers and the 24/7 operations team.</p>

<h2>SMTP Transport Architecture (<code>src/lib/email.ts</code>)</h2>
<p>The email engine dynamically retrieves SMTP credentials from the <code>SystemSetting</code> database table (configured via the admin panel) with fallback to environment variables:</p>
<pre>
const transporter = nodemailer.createTransport({{
  host: smtpHost,     // e.g. smtp-mail.outlook.com or smtp.gmail.com
  port: smtpPort,     // 587 (STARTTLS) or 465 (SSL)
  secure: smtpSecure, // false for 587, true for 465
  auth: {{
    user: smtpUser,   // projet15df@outlook.fr
    pass: smtpPass,   // App-specific password
  }},
}});
</pre>

<h2>Email 1: Passenger Confirmation Voucher</h2>
<ul>
    <li><strong>Subject Line:</strong> <code>Transfer Confirmation: FGO-49UJ (Paris Charles de Gaulle Airport → Disneyland Paris)</code></li>
    <li><strong>Branding:</strong> Deep Midnight Navy header with gold luxury typography.</li>
    <li><strong>Trip Specifications Table:</strong> Unique Reference Code, Route, Pickup Address, Dropoff Address, Date &amp; Time, Vehicle Class, Passenger/Bag counts, and Flight Number.</li>
    <li><strong>Formatted Currency:</strong> Euro symbol strictly placed before the amount (<code>€80</code>) matching international luxury travel standards.</li>
    <li><strong>Driver Meet &amp; Greet Notice:</strong> Highlights that the English-speaking chauffeur tracks flights live on airport radar and waits at the terminal arrival gate holding a personalized name greeting board.</li>
    <li><strong>Payment Terms:</strong> Confirms zero deposit required, with payment to the chauffeur on arrival in cash or by credit card.</li>
</ul>

<h2>Email 2: 24/7 Operations / Owner Dispatch Alert</h2>
<ul>
    <li><strong>Subject Line:</strong> <code>[DISPATCH ALERT] NEW BOOKING: FGO-49UJ - Sarah Jenkins (€80)</code></li>
    <li><strong>Operations Data:</strong> Full customer contact info, flight radar code, consolidated add-on notes, and exact cash fare to collect.</li>
    <li><strong>WhatsApp Chauffeur Dispatch Button:</strong> Deep link pre-populated with full trip specs for instant driver assignment:</li>
</ul>
<pre>
https://wa.me/?text=FranceGo%20Alert!%20Ref:%20FGO-49UJ%0ACustomer:%20Sarah%20Jenkins...
</pre>

<h2>WhatsApp Chauffeur Dispatch Template (<code>src/lib/utils.ts</code>)</h2>
<pre>
*FRANCEGO - DISPATCH ORDER*
----------------------------------------
*Ref:* FGO-49UJ
*Date/Time:* 25 Nov 2026 at 14:30
*Vehicle:* Economy Minivan (1-8 Pax)

*Pickup:* Terminal 2E, Charles de Gaulle Airport
*Dropoff:* Disney's Newport Bay Club, Disneyland Paris
*Flight/Train:* AF 1234 (Live Radar Tracked)

*Passenger:* Sarah Jenkins
*Phone:* +447911123456
*Pax:* 4 | *Bags:* 4
*Child Seats:* 1 Baby, 1 Booster

*CASH FARE TO COLLECT:* €80
*Notes:* Terminal 2E arrivals.
----------------------------------------
Please confirm driver assignment.
</pre>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 11. LINUX VPS DEPLOYMENT, HARDENING & SECURITY MANUAL                     -->
<!-- ========================================================================= -->
<h1>11. Linux VPS Deployment, Hardening &amp; Production Setup Manual</h1>

<p>This section provides a step-by-step sysadmin manual for deploying, hardening, and maintaining FranceGo on a clean Linux VPS server (Ubuntu 22.04 / 24.04 LTS).</p>

<h2>Production Server Specification</h2>
<table>
    <tr><th>Parameter</th><th>Target Production Setting</th><th>Notes</th></tr>
    <tr><td><strong>Hostname</strong></td><td><code>srv2088392</code></td><td>Configured in <code>/etc/hosts</code></td></tr>
    <tr><td><strong>Public IPv4</strong></td><td><code>141.136.36.40</code></td><td>DNS A Records for <code>francegotransfers.io</code></td></tr>
    <tr><td><strong>Operating System</strong></td><td>Ubuntu 22.04 LTS or 24.04 LTS</td><td>64-bit x86_64 architecture</td></tr>
    <tr><td><strong>Application Path</strong></td><td><code>/var/www/francego</code></td><td>Owned by user <code>francegotransfers</code></td></tr>
    <tr><td><strong>Service User</strong></td><td><code>francegotransfers</code></td><td>Dedicated non-root application user</td></tr>
    <tr><td><strong>Node.js Version</strong></td><td>Node.js 20.x or 22.x LTS</td><td>Installed via NodeSource</td></tr>
    <tr><td><strong>Process Manager</strong></td><td>PM2 (Cluster Mode)</td><td>Managed via systemd service</td></tr>
    <tr><td><strong>Web Server / Proxy</strong></td><td>Nginx 1.18+ with HTTP/2 &amp; TLS 1.3</td><td>Certbot SSL auto-renewal enabled</td></tr>
</table>

<h2>Step 1: Dedicated User Isolation &amp; Security Permissions</h2>
<pre>
# 1. Create the application user (if not exists)
sudo adduser --disabled-password --gecos "" francegotransfers
sudo usermod -aG sudo francegotransfers

# 2. Grant project directory ownership
sudo mkdir -p /var/www/francego
sudo chown -R francegotransfers:francegotransfers /var/www/francego

# 3. Apply standard directory &amp; file permissions
sudo find /var/www/francego -type d -exec chmod 755 {{}} \\;
sudo find /var/www/francego -type f -exec chmod 644 {{}} \\;

# 4. Strict lockdown on secret environment file
sudo chmod 600 /var/www/francego/.env
</pre>

<h2>Step 2: UFW Firewall Hardening</h2>
<pre>
# Reset and lock down firewall ports
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP (Let's Encrypt validation)
sudo ufw allow 443/tcp   # HTTPS (Production SSL traffic)
sudo ufw enable
</pre>

<div class="callout callout-red">
    <div class="callout-title">Critical Security Warning</div>
    Never open Port 3000 (Next.js) or Port 5432 (PostgreSQL) publicly in UFW. All web traffic must enter exclusively through Nginx on Port 443, and the database must bind solely to local loopback (<code>127.0.0.1</code>).
</div>

<h2>Step 3: PostgreSQL 16 Native Database Provisioning</h2>
<pre>
# Install PostgreSQL 16
sudo apt update &amp;&amp; sudo apt install -y postgresql postgresql-contrib

# Provision database and application user
sudo -u postgres psql &lt;&lt;EOF
CREATE DATABASE francego_db;
CREATE USER francego_user WITH ENCRYPTED PASSWORD 'StrongSecretDBPassword2026!';
GRANT ALL PRIVILEGES ON DATABASE francego_db TO francego_user;
ALTER DATABASE francego_db OWNER TO francego_user;
\\\\c francego_db
GRANT ALL ON SCHEMA public TO francego_user;
EOF

# Initialize complete database schema &amp; seed data
cd /var/www/francego
PGPASSWORD='StrongSecretDBPassword2026!' psql -U francego_user -d francego_db -h localhost -f database_init.sql
</pre>

<div class="page-break"></div>

<h2>Step 4: Environment Variables File (<code>/var/www/francego/.env</code>)</h2>
<p>Create the production <code>.env</code> file with strict <code>600</code> permissions:</p>

<pre>
# Production PostgreSQL Connection
DATABASE_URL="postgresql://francego_user:StrongSecretDBPassword2026!@localhost:5432/francego_db?schema=public"

# Admin Back-Office Credentials
ADMIN_EMAIL="admin@francego.com"
ADMIN_PASSWORD="YourStrongAdminPassword2026!"
JWT_SECRET="e9a4f2c8d10b7348a5c219f8e40b73c2a19f8e40b73c219f8e40b73c219f8e40"

# B2B Partner API Key
PARTNER_API_KEY="ffs_live_9b4e1872a0f845d0b135c91f6e2410a8"

# Google Maps Platform (Routes API &amp; Places API New)
GOOGLE_MAPS_API_KEY="AIzaSyYourSecretGoogleMapsKey2026"
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY="AIzaSyYourSecretGoogleMapsKey2026"
GOOGLE_PLACE_ID="ChIJK_W2Fipt5kcRCOpTeqfLY6g"

# TripAdvisor Content API
TRIPADVISOR_API_KEY="YourTripAdvisorKey"
TRIPADVISOR_LOCATION_ID="12345678"

# Transactional SMTP Relay
SMTP_HOST="smtp-mail.outlook.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="projet15df@outlook.fr"
SMTP_PASS="YourOutlookAppPassword"
ADMIN_DISPATCH_EMAIL="projet15df@outlook.fr"
</pre>

<h2>Step 5: Nginx Reverse Proxy Configuration (<code>/etc/nginx/sites-available/francego</code>)</h2>
<pre>
server {{
    listen 80;
    server_name francegotransfers.io www.francegotransfers.io;
    return 301 https://$host$request_uri;
}}

server {{
    listen 443 ssl http2;
    server_name francegotransfers.io www.francegotransfers.io;

    ssl_certificate /etc/letsencrypt/live/francegotransfers.io/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/francegotransfers.io/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Client Request &amp; Upload Limits
    client_max_body_size 12M;

    # Static Uploads Direct Delivery
    location /uploads/ {{
        alias /var/www/francego/uploads/;
        expires 30d;
        add_header Cache-Control "public, no-transform";
        try_files $uri =404;
    }}

    # Next.js Reverse Proxy
    location / {{
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }}
}}
</pre>

<h2>Step 6: SSL Certificate Generation &amp; PM2 Startup</h2>
<pre>
# Enable Nginx Site
sudo ln -s /etc/nginx/sites-available/francego /etc/nginx/sites-enabled/
sudo nginx -t &amp;&amp; sudo systemctl reload nginx

# Issue Let's Encrypt SSL
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d francegotransfers.io -d www.francegotransfers.io

# Start FranceGo via PM2
cd /var/www/francego
pm2 start npm --name "francego" -- start
pm2 save
pm2 startup
</pre>

<div class="page-break"></div>

<!-- ========================================================================= -->
<!-- 12. CI/CD REDEPLOYMENT PIPELINE, BACKUPS & DISASTER RECOVERY               -->
<!-- ========================================================================= -->
<h1>12. CI/CD Redeployment Pipeline, Backups &amp; Disaster Recovery</h1>

<h2>Automated 1-Line Deployment Command</h2>
<p>To deploy new feature releases, database schema updates, or fixes from GitHub to the production VPS, execute the verified single command string:</p>

<div class="callout callout-green">
    <div class="callout-title">Official VPS Redeployment Pipeline</div>
    <pre>cd /var/www/francego &amp;&amp; git pull origin production-postgres-manual &amp;&amp; npm run build &amp;&amp; pm2 reload francego</pre>
</div>

<h2>What This Pipeline Executes</h2>
<ol>
    <li><code>git pull origin production-postgres-manual</code>: Pulls the latest tested commits from the production branch.</li>
    <li><code>npm run build</code>: Compiles Next.js 15 pages, API endpoints, Tailwind CSS, and server-side bundles into <code>.next/standalone</code>.</li>
    <li><code>pm2 reload francego</code>: Performs zero-downtime cluster process reload without disconnecting active passenger sessions.</li>
</ol>

<h2>Automated PostgreSQL Database Backups</h2>
<p>To ensure business continuity, set up daily automated backups using <code>pg_dump</code>:</p>

<pre>
# Create backups directory
sudo mkdir -p /var/backups/francego
sudo chown francegotransfers:francegotransfers /var/backups/francego

# Add daily backup to crontab (Runs at 03:00 AM daily)
crontab -e

# Insert this cron line:
0 3 * * * PGPASSWORD='StrongSecretDBPassword2026!' pg_dump -U francego_user -h localhost francego_db | gzip > /var/backups/francego/francego_backup_$(date +\\\\%Y\\\\%m\\\\%d).sql.gz

# Retain only last 30 days of backups:
0 4 * * * find /var/backups/francego -name "francego_backup_*.sql.gz" -mtime +30 -exec rm {{}} \\;
</pre>

<h2>Database Restore Procedure</h2>
<p>In the event of database recovery or server migration:</p>
<pre>
# Decompress and restore database dump
gunzip -c /var/backups/francego/francego_backup_20261121.sql.gz | psql -U francego_user -d francego_db -h localhost
</pre>

<h2>Operations Health Checklist &amp; Troubleshooting</h2>
<table>
    <tr><th>Symptom / Error</th><th>Root Cause</th><th>Remediation Step</th></tr>
    <tr><td><code>502 Bad Gateway</code></td><td>PM2 Next.js process stopped or crashed</td><td>Check <code>pm2 status</code> and restart with <code>pm2 restart francego</code>. Check <code>pm2 logs francego --err</code>.</td></tr>
    <tr><td><code>PrismaClientInitializationError</code></td><td>PostgreSQL service down or credentials mismatch</td><td>Check <code>sudo systemctl status postgresql</code>. Verify <code>DATABASE_URL</code> in <code>.env</code>.</td></tr>
    <tr><td><code>SMTP Connection Timeout</code></td><td>Firewall blocking outbound port 587 or bad credentials</td><td>Verify port 587 outbound; ensure app-specific password is generated if using Outlook/Gmail 2FA.</td></tr>
    <tr><td><code>Google Distance Error</code></td><td>Missing Routes API or Places API (New) enablement</td><td>Ensure Google Cloud Console has <strong>Routes API</strong> and <strong>Places API (New)</strong> enabled with no restriction blocking.</td></tr>
    <tr><td>Image Upload Fails (<code>413</code>)</td><td>Payload exceeds Nginx client body limit</td><td>Ensure <code>client_max_body_size 12M;</code> is configured in <code>/etc/nginx/sites-available/francego</code>.</td></tr>
</table>

<div style="margin-top: 50px; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 9.5pt; color: #64748b;">
    © 2026 FranceGo VIP Transfers &amp; Tours. All rights reserved. Platform system specification and technical manual.
</div>

</body>
</html>
"""

# =============================================================================
# GENERATE MASTER PDF FILES
# =============================================================================
if __name__ == "__main__":
    docs_pdf_path = os.path.join(DOCS_DIR, "FranceGo_Complete_Platform_Documentation.pdf")
    root_pdf_path = os.path.abspath("FranceGo_Complete_Platform_Documentation.pdf")
    desktop_pdf_path = r"C:\Users\alok4\OneDrive\Desktop\FranceGo_Complete_Platform_Documentation.pdf"

    print("Generating Master Documentation PDF...")
    success = generate_pdf(html_content, docs_pdf_path)

    if success and os.path.exists(docs_pdf_path):
        # Also copy to root and Desktop for user convenience
        shutil.copyfile(docs_pdf_path, root_pdf_path)
        print(f"Copied Master PDF to Root: {root_pdf_path} ({os.path.getsize(root_pdf_path):,} bytes)")
        if os.path.exists(os.path.dirname(desktop_pdf_path)):
            shutil.copyfile(docs_pdf_path, desktop_pdf_path)
            print(f"Copied Master PDF to Desktop: {desktop_pdf_path}")
        print("\nAll documentation PDFs generated successfully!")
    else:
        print("\nPDF generation encountered an error.")
