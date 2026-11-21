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
        content: "FranceGo API Reference & Integration Guide";
        font-size: 8pt;
        color: #64748b;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    @bottom-left {
        content: "FranceGo (FastForward Shuttle) — B2B Partner & Systems API Documentation";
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
    font-size: 11pt;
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
    margin-bottom: 0.5em;
}

h1 {
    font-size: 19pt;
    border-bottom: 2px solid #c5a059;
    padding-bottom: 6px;
    margin-top: 0;
}

h2 {
    font-size: 14pt;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 4px;
    color: #0b192c;
}

h3 {
    font-size: 11.5pt;
    color: #334155;
}

p, ul, ol {
    margin-top: 0;
    margin-bottom: 0.8em;
}

ul, ol {
    padding-left: 22px;
}

li {
    margin-bottom: 0.3em;
}

code {
    background: #f1f5f9;
    color: #0f172a;
    padding: 1.5px 5px;
    border-radius: 4px;
    font-size: 9pt;
    font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
    border: 1px solid #e2e8f0;
}

pre {
    background: #0f172a;
    color: #f8fafc;
    padding: 12px 14px;
    border-radius: 6px;
    font-size: 8.5pt;
    line-height: 1.45;
    font-family: Consolas, "Liberation Mono", Menlo, Courier, monospace;
    overflow-x: auto;
    page-break-inside: avoid;
    margin-bottom: 1em;
    border-left: 4px solid #c5a059;
}

table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 1.2em;
    font-size: 9pt;
    page-break-inside: avoid;
}

th, td {
    padding: 7px 10px;
    text-align: left;
    border-bottom: 1px solid #e2e8f0;
}

th {
    background: #0b192c;
    color: #ffffff;
    font-weight: 700;
    font-size: 8.5pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

tr:nth-child(even) td {
    background: #f8fafc;
}

.badge {
    display: inline-block;
    padding: 2px 7px;
    border-radius: 4px;
    font-size: 7.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.badge-navy { background: #0b192c; color: #ffffff; }
.badge-gold { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
.badge-green { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
.badge-blue { background: #e0f2fe; color: #075985; border: 1px solid #bae6fd; }
.badge-red { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }

.callout {
    padding: 12px 15px;
    border-radius: 6px;
    margin-bottom: 1.2em;
    font-size: 9.5pt;
    page-break-inside: avoid;
}

.callout-gold {
    background: #fffbeb;
    border-left: 4px solid #c5a059;
    color: #92400e;
}

.callout-blue {
    background: #f0f9ff;
    border-left: 4px solid #0284c7;
    color: #0369a1;
}

.callout-title {
    font-weight: 700;
    font-size: 10pt;
    margin-bottom: 4px;
    color: #0b192c;
}

.cover-page {
    text-align: center;
    padding-top: 40px;
    padding-bottom: 30px;
}

.cover-badge-top {
    display: inline-block;
    padding: 5px 16px;
    background: #0b192c;
    color: #c5a059;
    border: 1px solid #c5a059;
    border-radius: 30px;
    font-size: 9.5pt;
    font-weight: 700;
    letter-spacing: 2px;
    text-transform: uppercase;
    margin-bottom: 24px;
}

.cover-title {
    font-family: Georgia, serif;
    font-size: 26pt;
    color: #0b192c;
    font-weight: 700;
    line-height: 1.2;
    margin-bottom: 14px;
}

.cover-subtitle {
    font-size: 13pt;
    color: #475569;
    max-width: 620px;
    margin: 0 auto 30px auto;
    line-height: 1.5;
}

.cover-meta {
    max-width: 580px;
    margin: 30px auto 0 auto;
    text-align: left;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 16px 20px;
    font-size: 9.5pt;
}

.toc-item {
    display: flex;
    justify-content: space-between;
    padding: 7px 0;
    border-bottom: 1px dotted #cbd5e1;
    font-size: 10pt;
}

.toc-title {
    font-weight: 600;
    color: #0b192c;
}

.toc-number {
    font-weight: 700;
    color: #c5a059;
    margin-right: 6px;
}
"""

def generate_pdf(html_text, output_filename):
    browser_bin = get_browser_path()
    temp_html = os.path.abspath(f"temp_{output_filename}.html")
    user_data = os.path.abspath(f"temp_profile_{output_filename}")

    with open(temp_html, "w", encoding="utf-8") as f:
        f.write(html_text)

    abs_pdf = os.path.join(DOCS_DIR, output_filename)

    cmd = [
        browser_bin,
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        f"--user-data-dir={user_data}",
        "--no-pdf-header-footer",
        f"--print-to-pdf={abs_pdf}",
        temp_html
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

api_html_content = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>FranceGo (FastForward Shuttle) — API Reference &amp; Integration Guide</title>
<style>{COMMON_CSS}</style>
</head>
<body>

<!-- COVER PAGE -->
<div class="cover-page">
    <div class="cover-badge-top">FRANCEGO VIP TRANSFERS &amp; TOURS</div>
    <div class="cover-title">API Reference &amp; Integration Guide</div>
    <div class="cover-subtitle">
        Comprehensive developer manual for the secure B2B Partner API, live route and pricing catalogs, automated reservation submission, and external service webhooks.
    </div>

    <div style="margin: 22px 0;">
        <span class="badge badge-navy">B2B PARTNER API v1</span>
        <span class="badge badge-gold">REST &amp; JSON</span>
        <span class="badge badge-green">LIVE PRODUCTION</span>
        <span class="badge badge-blue">CONSTANT-TIME AUTH</span>
    </div>

    <div class="cover-meta">
        <table style="border: none; margin: 0;">
            <tr style="background: none;"><td style="border: none; padding: 4px 0; width: 38%;"><strong>API Base URL:</strong></td><td style="border: none; padding: 4px 0;"><code>https://francegotransfers.io</code></td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Authentication Standard:</strong></td><td style="border: none; padding: 4px 0;"><code>X-API-Key</code> / <code>Bearer</code> Header</td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Protocol &amp; Format:</strong></td><td style="border: none; padding: 4px 0;">HTTPS / TLS 1.3 / JSON</td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Back-Office Portal:</strong></td><td style="border: none; padding: 4px 0;"><code>/ffs-portal-sec-99x</code></td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Technical Support:</strong></td><td style="border: none; padding: 4px 0;"><code>projet15df@outlook.fr</code> | +33 7 81 11 83 94</td></tr>
            <tr style="background: none;"><td style="border: none; padding: 4px 0;"><strong>Specification Release:</strong></td><td style="border: none; padding: 4px 0;">November 2026 (v2.4)</td></tr>
        </table>
    </div>
</div>

<div class="page-break"></div>

<!-- TABLE OF CONTENTS -->
<h1>Table of Contents</h1>
<div style="margin: 20px 0;">
    <div class="toc-item"><span class="toc-title"><span class="toc-number">1.</span> Overview &amp; Supported APIs</span><span>3</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">2.</span> Secure B2B Partner API Channel</span><span>4</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">3.</span> Endpoint Reference: GET /api/v1/partner/routes</span><span>5</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">4.</span> Endpoint Reference: POST /api/v1/partner/bookings</span><span>6</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">5.</span> Endpoint Reference: GET /api/v1/partner/bookings/[bookingRef]</span><span>7</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">6.</span> External Third-Party APIs (TripAdvisor, Google, SMTP)</span><span>8</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">7.</span> Internal REST Endpoints (Reviews &amp; Contact CRM)</span><span>9</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">8.</span> Environment Variables Reference</span><span>10</span></div>
    <div class="toc-item"><span class="toc-title"><span class="toc-number">9.</span> Code Integration Examples (TypeScript, Python, cURL)</span><span>11</span></div>
</div>

<div class="callout callout-blue">
    <div class="callout-title">Integration Scope</div>
    This technical manual defines the integration standards for travel agencies, corporate booking platforms, concierge partners, and affiliate portals transmitting reservations directly into FranceGo's dispatch database.
</div>

<div class="page-break"></div>

<!-- 1. OVERVIEW -->
<h1>1. Overview &amp; Supported APIs</h1>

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

<div class="page-break"></div>

<!-- 2. SECURE B2B PARTNER CHANNEL -->
<h1>2. Secure B2B Partner API Channel</h1>

<p>Partner platforms transmit reservation payloads to FranceGo. Bookings automatically populate the Admin Back-Office (<code>/ffs-portal-sec-99x/bookings</code>), calculate route fares dynamically from the database, trigger dual HTML email dispatch (Passenger Voucher + Admin Dispatch Alert), and allow live status polling.</p>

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
<p><em>Note: Any additional custom locations created by administrators in <code>/ffs-portal-sec-99x/locations</code> are immediately accessible via their assigned shortCode.</em></p>

<h2>Supported Vehicle Tiers</h2>
<table>
    <tr><th>Vehicle Tier Identifier</th><th>Display Label</th><th>Passenger Capacity</th><th>Luggage Capacity</th></tr>
    <tr><td><code>SEDAN</code></td><td>Berline Sedan</td><td>1–3 Passengers</td><td>3 Luggage Items</td></tr>
    <tr><td><code>ECONOMY_VAN</code></td><td>Economy Minivan</td><td>1–8 Passengers</td><td>8 Luggage Items</td></tr>
    <tr><td><code>BUSINESS_VAN</code></td><td>VIP Business Van</td><td>1–7 Passengers</td><td>7 Luggage Items</td></tr>
    <tr><td><code>MINIBUS</code></td><td>Executive Group Minibus</td><td>1–16 Passengers</td><td>16 Luggage Items</td></tr>
</table>

<div class="page-break"></div>

<!-- 3. GET ROUTES -->
<h1>3. Endpoint Reference: Query Routes &amp; Pricing Catalog</h1>
<p><span class="badge badge-blue">GET</span> <code>/api/v1/partner/routes</code></p>

<p>Returns all active locations, categories, and routes with their live admin-configured prices (<code>SEDAN</code>, <code>ECONOMY_VAN</code>, <code>BUSINESS_VAN</code>, <code>MINIBUS</code>) directly from the database.</p>

<h3>Request Headers</h3>
<pre>X-API-Key: ffs_partner_live_secret_key_2026</pre>

<h3>Success Response (<code>200 OK</code>)</h3>
<pre>{{
  "success": true,
  "updatedAt": "2026-10-05T00:55:00.000Z",
  "categories": [
    {{ "key": "AIRPORT", "name": "Paris Airports", "sortOrder": 1 }},
    {{ "key": "AMUSEMENT_PARK", "name": "Euro Disney & Theme Parks", "sortOrder": 2 }},
    {{ "key": "CITY_CENTER", "name": "Paris City & Hotels", "sortOrder": 3 }},
    {{ "key": "TRAIN_STATION", "name": "Paris Train Stations", "sortOrder": 4 }},
    {{ "key": "PALACE", "name": "Excursions & Historic Places", "sortOrder": 5 }}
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
      "name": "Disneyland Paris Hotels & Parks",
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
      "destinationName": "Disneyland Paris Hotels & Parks",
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

<div class="page-break"></div>

<!-- 4. POST BOOKINGS -->
<h1>4. Endpoint Reference: Create Partner Booking</h1>
<p><span class="badge badge-green">POST</span> <code>/api/v1/partner/bookings</code></p>

<p>Creates a new transfer reservation in the database and dispatches confirmation receipts to both the passenger and the admin dispatch team.</p>

<h3>Request Headers</h3>
<pre>Content-Type: application/json
X-API-Key: ffs_partner_live_secret_key_2026</pre>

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
  "notes": "VIP Meet & Greet required",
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
  "route": "Paris Charles de Gaulle Airport (CDG) → Disneyland Paris Hotels & Parks (DLP)",
  "pickupDateTime": "2026-09-10T14:30:00.000Z",
  "adminPanelUrl": "/ffs-portal-sec-99x/bookings"
}}</pre>

<div class="page-break"></div>

<!-- 5. GET BOOKING STATUS -->
<h1>5. Endpoint Reference: Poll Booking Status</h1>
<p><span class="badge badge-blue">GET</span> <code>/api/v1/partner/bookings/[bookingRef]</code></p>

<p>Polls live reservation status (<code>PENDING</code>, <code>CONFIRMED</code>, <code>DISPATCHED</code>, <code>COMPLETED</code>, <code>CANCELLED</code>) from the database.</p>

<h3>Request Headers</h3>
<pre>X-API-Key: ffs_partner_live_secret_key_2026</pre>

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
    "name": "Disneyland Paris Hotels & Parks",
    "shortCode": "DLP"
  }},
  "pickupAddress": "CDG Terminal 2F Arrival Gate",
  "dropoffAddress": "Disneyland Sequoia Lodge Hotel",
  "pickupDateTime": "2026-09-10T14:30:00.000Z",
  "vehicleTier": "ECONOMY_VAN",
  "passengers": 4,
  "totalFareEur": 90,
  "flightOrTrainNumber": "AF1234",
  "notes": "[B2B Partner Booking | Ref: PARTNER-REF-9921] VIP Meet & Greet required",
  "createdAt": "2026-09-06T17:12:30.000Z",
  "updatedAt": "2026-09-06T17:12:30.000Z"
}}</pre>

<div class="page-break"></div>

<!-- 6. EXTERNAL THIRD-PARTY APIS -->
<h1>6. External Third-Party APIs</h1>

<h2>A. TripAdvisor Content API</h2>
<ul>
    <li><strong>Endpoint:</strong> <code>https://api.content.tripadvisor.com/api/v1/location/{{locationId}}/details</code></li>
    <li><strong>Purpose:</strong> Dynamically pulls live location rating score, total review count, and official web link (cached for 1 hour via Next.js <code>revalidate: 3600</code>).</li>
    <li><strong>Config Variables:</strong>
        <ul>
            <li><code>TRIPADVISOR_API_KEY</code>: Your official TripAdvisor developer API key.</li>
            <li><code>TRIPADVISOR_LOCATION_ID</code>: The unique location ID of your business on TripAdvisor.</li>
        </ul>
    </li>
</ul>

<h2>B. Google Places API</h2>
<ul>
    <li><strong>Endpoint:</strong> <code>https://maps.googleapis.com/maps/api/place/details/json</code></li>
    <li><strong>Config Variable:</strong> <code>GOOGLE_PLACES_API_KEY</code></li>
    <li><strong>Purpose:</strong> Synchronizes Google business ratings and reviews with the public testimonials engine.</li>
</ul>

<h2>C. Transactional Mail SMTP API</h2>
<ul>
    <li><strong>Implementation:</strong> <code>src/lib/email.ts</code> using <code>nodemailer</code></li>
    <li><strong>Purpose:</strong> Dispatches dual HTML email receipts (Passenger Confirmation Voucher &amp; Admin Dispatch Alert with all HTML entities sanitized via <code>escapeHtml()</code>).</li>
    <li><strong>Fallback Behavior:</strong> If <code>SMTP_USER</code> or <code>SMTP_PASS</code> are not configured, the booking still completes and persists in the database without failing the client request.</li>
</ul>

<div class="page-break"></div>

<!-- 7. INTERNAL REST ENDPOINTS -->
<h1>7. Internal REST Endpoints</h1>

<h2>GET /api/reviews/external</h2>
<p>Returns unified external ratings and review counts (live from TripAdvisor Content API when configured, or verified fallback metrics otherwise).</p>
<pre>{{
  "source": "TripAdvisor Live API",
  "rating": 4.9,
  "numReviews": 1420,
  "rankingString": "#1 of 128 Transportation Services in Paris",
  "webUrl": "https://www.tripadvisor.com"
}}</pre>

<h2>POST /api/contact</h2>
<p>Public endpoint for submitting customer contact inquiries from <code>/contact-us</code>.</p>
<ul>
    <li><strong>Security:</strong> Rate-limited to 5 requests / hour per IP address; validates email syntax and field length.</li>
    <li><strong>Payload:</strong> <code>{{ "name": "Jane Doe", "email": "jane@example.com", "phone": "+33600000000", "subject": "Custom Quote", "message": "Need a transfer for 6 guests." }}</code></li>
</ul>

<h2>GET /api/contact</h2>
<p>Protected admin endpoint returning all customer inquiries ordered by <code>createdAt DESC</code>. Requires valid <code>ffs_admin_session</code> HTTP-only cookie.</p>

<h2>PATCH &amp; DELETE /api/contact/[id]</h2>
<p>Protected admin endpoints to update an inquiry's status (<code>UNREAD</code>, <code>READ</code>, <code>REPLIED</code>, <code>ARCHIVED</code>) or permanently delete an inquiry record.</p>

<div class="page-break"></div>

<!-- 8. ENVIRONMENT VARIABLES REFERENCE -->
<h1>8. Environment Variables Reference</h1>

<pre>
# Database Connection (PostgreSQL 16 Native)
DATABASE_URL="postgresql://francego_user:STRONG_PASSWORD@localhost:5432/francego_db?schema=public"

# Admin Authentication & Security
ADMIN_EMAIL="admin@francego.com"
ADMIN_PASSWORD="SecureProductionPassword2026!"
JWT_SECRET="YourLongRandom32ByteHexSecretKeyHere"

# B2B Partner API Secret Key
PARTNER_API_KEY="ffs_partner_live_secret_key_2026"

# TripAdvisor API Configuration (Optional)
TRIPADVISOR_API_KEY="your_tripadvisor_api_key_here"
TRIPADVISOR_LOCATION_ID="12345678"

# Google Maps Platform (Address Autocomplete & Routes Distance)
GOOGLE_MAPS_API_KEY="AIzaSyYourGoogleMapsApiKeyHere"

# SMTP Email Dispatch (Nodemailer)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_SECURE="false"
SMTP_USER="francegotransfers@gmail.com"
SMTP_PASS="your-gmail-app-password"
ADMIN_DISPATCH_EMAIL="projet15df@outlook.fr"
</pre>

<div class="page-break"></div>

<!-- 9. CODE INTEGRATION EXAMPLES -->
<h1>9. Code Integration Examples</h1>

<h2>A. Partner Website (TypeScript / JavaScript POST)</h2>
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

<h2>B. Status Polling (TypeScript / JavaScript GET)</h2>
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

<h2>C. cURL Quick Test Command</h2>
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

</body>
</html>
"""

if __name__ == "__main__":
    print("Generating Standalone API Reference & Integration Guide PDF...")
    output_pdf = "FranceGo_API_Reference_and_Integration_Guide.pdf"
    success = generate_pdf(api_html_content, output_pdf)
    
    if success:
        src = os.path.join(DOCS_DIR, output_pdf)
        dst_root = os.path.abspath(output_pdf)
        shutil.copy2(src, dst_root)
        print(f"Copied API PDF to Root: {dst_root} ({os.path.getsize(dst_root):,} bytes)")
        
        # Also copy directly to Windows Desktop
        desktop_dir = r"C:\Users\alok4\OneDrive\Desktop"
        if os.path.exists(desktop_dir):
            dst_desktop = os.path.join(desktop_dir, output_pdf)
            shutil.copy2(src, dst_desktop)
            print(f"Copied API PDF to Desktop: {dst_desktop}")
            
        print("\nAPI Documentation PDF generated successfully!")
