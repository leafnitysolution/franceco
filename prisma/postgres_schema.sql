-- =============================================================================
-- FranceGo (FastForward Shuttle) - Complete PostgreSQL Production Script
-- =============================================================================
-- This single file contains everything needed for the client VPS deployment:
-- 1. All Table DDLs, Constraints, Foreign Keys & Indexes
-- 2. All 5 Location Categories (Airports, Theme Parks, City, Stations, Excursions)
-- 3. All 14 Hub Locations (CDG, Orly, Beauvais, Disneyland, Parc Asterix, etc.)
-- 4. All 25 Core Routes (Every single dropdown and route in the Header & Footer)
-- 5. Default Verified Customer Reviews
--
-- USAGE ON CLIENT VPS:
--   psql -U your_postgres_user -d your_database_name -f database_init.sql
-- =============================================================================

BEGIN;

-- Force UTF-8 client encoding for accents, euro signs and special characters
SET client_encoding = 'UTF8';

-- -----------------------------------------------------------------------------
-- 1. Table: LocationCategory
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "LocationCategory" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocationCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LocationCategory_key_key" ON "LocationCategory"("key");

-- -----------------------------------------------------------------------------
-- 2. Table: Location
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Location" (
    "id" TEXT NOT NULL,
    "shortCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'AIRPORT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Location_shortCode_key" ON "Location"("shortCode");

-- -----------------------------------------------------------------------------
-- 3. Table: Route
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Route" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "originId" TEXT NOT NULL,
    "destinationId" TEXT NOT NULL,
    "distanceKm" DOUBLE PRECISION NOT NULL,
    "estDurationMinutes" INTEGER NOT NULL,
    "sedanPriceEur" DOUBLE PRECISION NOT NULL,
    "economyVanPriceEur" DOUBLE PRECISION NOT NULL,
    "businessVanPriceEur" DOUBLE PRECISION NOT NULL,
    "minibusPriceEur" DOUBLE PRECISION NOT NULL DEFAULT 180,
    "imageUrl" TEXT,
    "h1Heading" TEXT NOT NULL,
    "metaTitle" TEXT NOT NULL,
    "metaDescription" TEXT NOT NULL,
    "overviewText" TEXT NOT NULL,
    "faqs" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Route_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Route_originId_fkey" FOREIGN KEY ("originId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Route_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "Route_slug_key" ON "Route"("slug");
CREATE INDEX IF NOT EXISTS "Route_originId_idx" ON "Route"("originId");
CREATE INDEX IF NOT EXISTS "Route_destinationId_idx" ON "Route"("destinationId");

-- Backwards-compatibility for existing Route tables
ALTER TABLE "Route" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;

-- -----------------------------------------------------------------------------
-- 4. Table: Booking
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Booking" (
    "id" TEXT NOT NULL,
    "bookingRef" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "originId" TEXT,
    "destinationId" TEXT,
    "pickupAddress" TEXT NOT NULL,
    "dropoffAddress" TEXT NOT NULL,
    "pickupDateTime" TIMESTAMP(3) NOT NULL,
    "flightOrTrainNumber" TEXT,
    "returnDateTime" TIMESTAMP(3),
    "returnFlightNumber" TEXT,
    "vehicleTier" TEXT NOT NULL,
    "passengers" INTEGER NOT NULL DEFAULT 1,
    "luggageCount" INTEGER NOT NULL DEFAULT 1,
    "babySeats" INTEGER NOT NULL DEFAULT 0,
    "boosterSeats" INTEGER NOT NULL DEFAULT 0,
    "totalFareEur" DOUBLE PRECISION NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Booking_originId_fkey" FOREIGN KEY ("originId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Booking_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "Booking_bookingRef_key" ON "Booking"("bookingRef");
CREATE INDEX IF NOT EXISTS "Booking_originId_idx" ON "Booking"("originId");
CREATE INDEX IF NOT EXISTS "Booking_destinationId_idx" ON "Booking"("destinationId");
CREATE INDEX IF NOT EXISTS "Booking_status_idx" ON "Booking"("status");

-- -----------------------------------------------------------------------------
-- 5. Table: Review
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Review" (
    "id" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT 'Paris, France',
    "routeText" TEXT NOT NULL DEFAULT 'Paris Airport Transfer',
    "rating" INTEGER NOT NULL DEFAULT 5,
    "title" TEXT,
    "comment" TEXT NOT NULL,
    "imageUrl" TEXT,
    "authorAvatar" TEXT,
    "source" TEXT NOT NULL DEFAULT 'TripAdvisor',
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- Backwards-compatibility migrations for existing tables
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "authorAvatar" TEXT;
ALTER TABLE "Review" ADD COLUMN IF NOT EXISTS "source" TEXT DEFAULT 'TripAdvisor';

-- -----------------------------------------------------------------------------
-- 6. Table: ContactSubmission
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "ContactSubmission" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "subject" TEXT NOT NULL DEFAULT 'General Transfer Inquiry',
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContactSubmission_pkey" PRIMARY KEY ("id")
);

-- =============================================================================


-- -----------------------------------------------------------------------------
-- 7. Table: SystemSetting (Dynamic API Keys & Integrations)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "SystemSetting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "group" TEXT NOT NULL DEFAULT 'GENERAL',
    "label" TEXT,
    "isSecret" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SystemSetting_key_key" ON "SystemSetting"("key");

-- DATA SEEDING (COMPLETE PRODUCTION DATA FOR ALL PAGES & DROPDOWNS)
-- =============================================================================

-- 1. Insert Location Categories
INSERT INTO "LocationCategory" ("id", "key", "name", "sortOrder", "createdAt", "updatedAt")
VALUES
    ('cat_airport', 'AIRPORT', 'Paris Airports', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('cat_disney', 'AMUSEMENT_PARK', 'Euro Disney & Theme Parks', 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('cat_city', 'CITY_CENTER', 'Paris City & Hotels', 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('cat_station', 'TRAIN_STATION', 'Paris Train Stations', 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('cat_palace', 'PALACE', 'Excursions & Historic Places', 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- 2. Insert Hub Locations
INSERT INTO "Location" ("id", "shortCode", "name", "category", "createdAt", "updatedAt")
VALUES
    ('loc_cdg', 'CDG', 'Paris Charles de Gaulle Airport (CDG)', 'AIRPORT', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_ory', 'ORY', 'Paris Orly Airport (ORY)', 'AIRPORT', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_bva', 'BVA', 'Paris Beauvais Tillé Airport (BVA)', 'AIRPORT', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_dlp', 'DLP', 'Disneyland Paris Hotels & Parks', 'AMUSEMENT_PARK', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_astx', 'ASTX', 'Parc Astérix & Hotels', 'AMUSEMENT_PARK', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_par', 'PAR', 'Paris City Center (All Arrondissements)', 'CITY_CENTER', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_gdn', 'GDN', 'Gare du Nord & Paris Train Stations', 'TRAIN_STATION', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_vers', 'VERS', 'Château de Versailles & Hotels', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_giv', 'GIV', 'Fondation Claude Monet Giverny & Village', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_ftb', 'FTB', 'Château de Fontainebleau & Barbizon', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_chmp', 'CHMP', 'Champagne Region & Reims Cathedral', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_norm', 'NORM', 'Normandy D-Day Beaches & Caen', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_msm', 'MSM', 'Mont Saint-Michel Abbey & Bay', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('loc_loire', 'LOIRE', 'Loire Valley Châteaux & Amboise', 'PALACE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("shortCode") DO NOTHING;

-- 3. Insert All 25 Core Routes (Matching Every Header Dropdown, Footer, & Route Page)
INSERT INTO "Route" (
    "id", "slug", "isActive", "isFeatured", "originId", "destinationId",
    "distanceKm", "estDurationMinutes",
    "sedanPriceEur", "economyVanPriceEur", "businessVanPriceEur", "minibusPriceEur",
    "h1Heading", "metaTitle", "metaDescription", "overviewText", "faqs",
    "createdAt", "updatedAt"
)
VALUES
    -- A. AIRPORT TO DISNEYLAND
    (
        'route_cdg_dlp', 'cdg-to-disneyland-paris', true, true, 'loc_cdg', 'loc_dlp',
        45.0, 45, 70.0, 90.0, 120.0, 180.0,
        'Private Transfer from CDG Airport to Disneyland Paris',
        'CDG Airport to Disneyland Paris Shuttle | Fixed Fares from 70€',
        'Book door-to-door private transfers from Paris Charles de Gaulle (CDG) to Disneyland Paris.',
        'Enjoy a stress-free private transfer directly from Charles de Gaulle Airport (CDG) to your Disneyland Paris hotel.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_ory_dlp', 'orly-to-disneyland-paris', true, true, 'loc_ory', 'loc_dlp',
        48.0, 50, 90.0, 110.0, 140.0, 200.0,
        'Private Transfer from Orly Airport to Disneyland Paris',
        'Orly Airport (ORY) to Disneyland Paris Taxi & Shuttle from 90€',
        'Direct private shuttle service from Paris Orly Airport to Disneyland hotels & resorts.',
        'Travel hassle-free between Paris Orly Airport (ORY) and Disneyland Paris.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_bva_dlp', 'beauvais-to-disneyland-paris', true, true, 'loc_bva', 'loc_dlp',
        110.0, 80, 130.0, 160.0, 190.0, 260.0,
        'Direct Private Shuttle Beauvais Airport to Disneyland Paris',
        'Beauvais Airport (BVA) to Disneyland Paris Private Transfer',
        'Comfortable private shuttle from Paris Beauvais Airport to Disneyland Paris.',
        'Paris Beauvais Airport is located 110 km north of Disneyland Paris.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- B. DISNEYLAND RETURN TO AIRPORTS
    (
        'route_dlp_cdg', 'disneyland-to-cdg-airport', true, false, 'loc_dlp', 'loc_cdg',
        45.0, 45, 70.0, 90.0, 120.0, 180.0,
        'Private Transfer from Disneyland Paris to CDG Airport',
        'Disneyland Paris to CDG Airport Shuttle | 70€ Fixed Rate',
        'Direct hotel pickup from Disneyland Paris to Charles de Gaulle Airport terminals.',
        'Seamless departure transfer from your Disneyland hotel lobby directly to CDG Airport.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_dlp_ory', 'disneyland-to-orly-airport', true, false, 'loc_dlp', 'loc_ory',
        48.0, 50, 90.0, 110.0, 140.0, 200.0,
        'Private Transfer from Disneyland Paris to Orly Airport',
        'Disneyland Paris to Orly Airport (ORY) Shuttle | 90€ Fixed Rate',
        'Direct hotel departure shuttle from Disneyland Paris to Paris Orly Airport terminals.',
        'Direct departure transfer from Disneyland Paris hotels to Paris Orly Airport.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- C. AIRPORT TO PARIS CITY
    (
        'route_cdg_par', 'cdg-to-paris-city', true, true, 'loc_cdg', 'loc_par',
        30.0, 40, 65.0, 85.0, 110.0, 170.0,
        'Private Airport Transfer CDG to Paris City Center',
        'CDG Airport to Paris City Center Taxi & Chauffeur | 65€ Fixed',
        'Book your private transfer from Paris CDG Airport to any address or hotel in central Paris.',
        'Arrive in Paris in style with door-to-door private transfers from CDG Airport.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_ory_par', 'orly-to-paris-city', true, true, 'loc_ory', 'loc_par',
        20.0, 30, 60.0, 80.0, 105.0, 160.0,
        'Private Transfer Orly Airport to Paris City Center',
        'Orly Airport (ORY) to Paris City Center Chauffeur | 60€ Fixed',
        'Direct private transfer service from Paris Orly Airport to Paris hotels.',
        'Fast and comfortable chauffeur transfers from Orly Airport to central Paris.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_bva_par', 'beauvais-to-paris-city', true, true, 'loc_bva', 'loc_par',
        85.0, 75, 120.0, 150.0, 180.0, 250.0,
        'Private Transfer Beauvais Airport to Paris City',
        'Beauvais Airport (BVA) to Paris City Center Shuttle',
        'Direct private transfer from Paris Beauvais Airport to Paris hotels.',
        'Relax in comfort on your journey from Beauvais Airport into Paris city center.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- D. PARIS CITY RETURN TO AIRPORTS
    (
        'route_par_cdg', 'paris-to-cdg-airport', true, false, 'loc_par', 'loc_cdg',
        30.0, 40, 65.0, 85.0, 110.0, 170.0,
        'Private Transfer from Paris City Center to CDG Airport',
        'Paris City to CDG Airport Taxi & Chauffeur | 65€ Fixed',
        'Punctual hotel pickup in Paris for departure flights at Charles de Gaulle Airport.',
        'Enjoy a peaceful departure ride from your Paris hotel directly to CDG Airport terminals.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_ory', 'paris-to-orly-airport', true, false, 'loc_par', 'loc_ory',
        20.0, 30, 60.0, 80.0, 105.0, 160.0,
        'Private Transfer Paris City Center to Orly Airport',
        'Paris City to Orly Airport (ORY) Taxi | Fixed 60€',
        'Direct private pickup from central Paris hotels to Orly Airport terminals.',
        'Relax on your way to Orly Airport with our private hotel pickup service.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- E. PARIS CITY TO DISNEYLAND
    (
        'route_par_dlp', 'paris-to-disneyland', true, true, 'loc_par', 'loc_dlp',
        40.0, 45, 70.0, 90.0, 120.0, 180.0,
        'Private Transfer Paris City Center to Disneyland Paris',
        'Paris City to Disneyland Paris Shuttle | 70€ Fixed Rate',
        'Direct family shuttle from central Paris hotels to Disneyland Paris.',
        'Comfortable day trip or hotel transfer from central Paris directly to Disneyland Paris.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- F. VERSAILLES PALACE TRANSFERS (IN HEADER DROPDOWN)
    (
        'route_par_vers', 'paris-to-versailles', true, true, 'loc_par', 'loc_vers',
        22.0, 35, 65.0, 85.0, 110.0, 160.0,
        'Private Transfer Paris to Château de Versailles',
        'Paris to Versailles Palace Private Shuttle | 65€ Fixed',
        'Direct private transfer from Paris hotels to Palace of Versailles.',
        'Enjoy a luxurious ride from central Paris to the historic Palace of Versailles.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_cdg_vers', 'cdg-to-versailles', true, false, 'loc_cdg', 'loc_vers',
        50.0, 55, 85.0, 110.0, 140.0, 200.0,
        'Private Transfer CDG Airport to Versailles',
        'CDG Airport to Palace of Versailles Chauffeur | Fixed Rate',
        'Direct private transfer from Charles de Gaulle Airport to Versailles hotels and palace.',
        'Travel directly from CDG Airport to Versailles in a private chauffeured car.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_vers_par', 'versailles-to-paris', true, false, 'loc_vers', 'loc_par',
        22.0, 35, 65.0, 85.0, 110.0, 160.0,
        'Private Transfer Versailles Palace to Paris City',
        'Versailles Palace to Paris Hotels Return Shuttle | Fixed 65€',
        'Pickup at Versailles Palace gates back to Paris hotels and apartments.',
        'Return comfortably from Versailles Palace to your Paris hotel without crowded trains.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- G. TRAIN STATION TRANSFERS (GARE DU NORD IN HEADER DROPDOWN)
    (
        'route_gdn_dlp', 'paris-train-stations-to-disneyland', true, true, 'loc_gdn', 'loc_dlp',
        38.0, 45, 70.0, 90.0, 120.0, 180.0,
        'Private Transfer Gare du Nord to Disneyland Paris',
        'Gare du Nord to Disneyland Paris Shuttle | 70€ Fixed',
        'Direct transfer from Eurostar Gare du Nord to Disneyland Paris.',
        'Driver greets you at the station platform exit holding a name sign for immediate transfer to Disney.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_gdn_par', 'paris-train-stations-to-paris', true, false, 'loc_gdn', 'loc_par',
        10.0, 20, 45.0, 60.0, 80.0, 120.0,
        'Private Transfer Paris Train Stations to Hotels',
        'Paris Train Stations (Gare du Nord/Gare de Lyon) to Hotel',
        'Platform meet and greet from Eurostar & TGV trains to Paris hotels.',
        'Direct chauffeur pickup from Eurostar, Thalys, or TGV platforms to your hotel.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),

    -- H. EXCURSIONS & DAY TRIPS (IN TOURS DROPDOWN)
    (
        'route_par_giv', 'paris-to-giverny', true, true, 'loc_par', 'loc_giv',
        75.0, 70, 120.0, 150.0, 180.0, 260.0,
        'Private Day Transfer Paris to Giverny (Monet Gardens)',
        'Paris to Giverny Monet Gardens Private Chauffeur | 120€ Fixed Rate',
        'Book private chauffeur transfers from Paris to Fondation Claude Monet in Giverny.',
        'Visit Claude Monet’s home and famous water lily gardens in Giverny with a dedicated private chauffeur.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_cdg_giv', 'cdg-to-giverny', true, false, 'loc_cdg', 'loc_giv',
        90.0, 80, 135.0, 165.0, 195.0, 280.0,
        'Private Transfer CDG Airport to Giverny Village',
        'CDG Airport to Giverny Private Shuttle | Fixed Rate',
        'Direct private transfer from Paris CDG Airport to Giverny hotels and gardens.',
        'Travel comfortably from CDG Airport directly to Normandy and Giverny village.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_cdg_astx', 'cdg-to-parc-asterix', true, false, 'loc_cdg', 'loc_astx',
        25.0, 25, 60.0, 80.0, 110.0, 160.0,
        'Private Transfer CDG Airport to Parc Astérix',
        'CDG Airport to Parc Astérix Shuttle | Fixed Rate',
        'Direct shuttle from CDG Airport to Parc Astérix hotels & theme park.',
        'Fast and convenient transfer from CDG Airport directly to Parc Astérix.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_astx', 'paris-to-parc-asterix', true, false, 'loc_par', 'loc_astx',
        40.0, 45, 75.0, 95.0, 125.0, 185.0,
        'Private Transfer Paris to Parc Astérix',
        'Paris City to Parc Astérix Shuttle | Fixed Rate',
        'Direct private shuttle from central Paris hotels to Parc Astérix theme park.',
        'Enjoy a fun-filled family trip from Paris to Parc Astérix in a private van.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_ftb', 'paris-to-fontainebleau', true, false, 'loc_par', 'loc_ftb',
        65.0, 65, 120.0, 150.0, 180.0, 260.0,
        'Private Transfer Paris to Château de Fontainebleau',
        'Paris to Fontainebleau Private Transfer | Fixed Rate',
        'Chauffeur service from Paris to Fontainebleau Palace & Barbizon village.',
        'Discover the royal Palace of Fontainebleau with private round-trip transfers from Paris.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_chmp', 'paris-to-champagne', true, true, 'loc_par', 'loc_chmp',
        145.0, 100, 220.0, 270.0, 320.0, 440.0,
        'Private Day Excursion Paris to Champagne & Reims',
        'Paris to Champagne Region Private Transfer | Reims Chauffeur',
        'Luxury private chauffeur day trip from Paris to Reims and Champagne vineyards.',
        'Experience Champagne cellars and Reims Cathedral with your dedicated private driver.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_norm', 'paris-to-normandy', true, true, 'loc_par', 'loc_norm',
        240.0, 150, 290.0, 350.0, 420.0, 560.0,
        'Private Chauffeur Tour Paris to Normandy D-Day Beaches',
        'Paris to Normandy D-Day Beaches Private Transfer',
        'Custom private driver tour from Paris to Omaha Beach, Caen, and Normandy memorial sites.',
        'Explore Normandy’s historic WWII landing beaches and coastal towns.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_msm', 'paris-to-mont-saint-michel', true, true, 'loc_par', 'loc_msm',
        360.0, 210, 380.0, 450.0, 530.0, 700.0,
        'Private Day Excursion Paris to Mont Saint-Michel',
        'Paris to Mont Saint-Michel Private Chauffeur Transfer',
        'Exclusive door-to-door private driver service from Paris to Mont Saint-Michel island abbey.',
        'Visit the world-famous UNESCO World Heritage Mont Saint-Michel abbey.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    ),
    (
        'route_par_loire', 'paris-to-loire-valley', true, true, 'loc_par', 'loc_loire',
        210.0, 140, 320.0, 380.0, 450.0, 600.0,
        'Private Chauffeur Transfer Paris to Loire Valley Châteaux',
        'Paris to Loire Valley Castles Private Transfer | Fixed Fare',
        'Private chauffeur excursion from Paris to Chambord, Chenonceau, and Loire castles.',
        'Tour the grand Renaissance châteaux of the Loire Valley with your private driver.',
        '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
ON CONFLICT ("slug") DO NOTHING;

-- 4. Insert Verified Customer Reviews
INSERT INTO "Review" ("id", "authorName", "location", "routeText", "rating", "title", "comment", "imageUrl", "authorAvatar", "source", "isPublished", "createdAt")
VALUES
    (
        'rev_1', 'Sarah & Family', 'London, UK 🇬🇧', 'CDG Airport → Disneyland Paris', 5,
        'Outstanding chauffeur, kids loved the trip!',
        'Outstanding service! Our chauffeur met us directly inside CDG Terminal 2F holding a sign with my name. He helped with all 4 of our heavy suitcases and had baby & booster seats already installed in the clean Mercedes van. Fantastic start to our Disney holiday!',
        '/images/reviews/review_family_travel.jpg', '/images/reviews/avatar_sarah.jpg', 'TripAdvisor',
        true, CURRENT_TIMESTAMP
    ),
    (
        'rev_2', 'Michael & David', 'New York, USA 🇺🇸', 'Orly Airport → Paris City Center', 5,
        'Punctual, luxurious van & fixed transparent fare',
        'Punctual, luxurious vehicle, and polite English-speaking driver. The fare was 100% fixed with no meters or hidden fees. Paid the driver upon arrival at our hotel. Highly recommended!',
        '/images/reviews/review_luxury_van.jpg', '/images/reviews/avatar_michael.jpg', 'Google Review',
        true, CURRENT_TIMESTAMP
    ),
    (
        'rev_3', 'Elena & Lucas', 'Madrid, Spain 🇪🇸', 'Beauvais Airport → Disneyland Paris', 5,
        'Direct hassle-free transfer from Beauvais to Disney',
        'Beauvais Airport is quite far from Disney, but our driver made the trip smooth and comfortable. Free booster seats for our kids, smooth driving, and great recommendations for Paris sightseeing.',
        '/images/reviews/review_family_disney.jpg', '/images/reviews/avatar_elena.jpg', 'TripAdvisor',
        true, CURRENT_TIMESTAMP
    ),
    (
        'rev_4', 'Jean-Pierre & Sophie', 'Montreal, Canada 🇨🇦', 'Paris City → Château de Versailles', 5,
        'Arrived early, very polite and impeccable Mercedes',
        'Booked a private chauffeur for our family trip to Versailles Palace. The driver arrived 10 minutes early at our Paris hotel lobby and was waiting right on time for our return pickup. 10/10 service!',
        '/images/reviews/review_couple_paris.jpg', '/images/reviews/avatar_jean.jpg', 'TripAdvisor',
        true, CURRENT_TIMESTAMP
    ),
    (
        'rev_5', 'Arthur & Emma', 'Manchester, UK 🇬🇧', 'Paris → Giverny Monet Gardens', 5,
        'Chauffeur was waiting right at terminal arrivals',
        'Wonderful day trip to Claude Monet gardens in Giverny. Our driver was extremely accommodating, courteous, and professional!',
        '/images/reviews/review_airport_meet.jpg', '/images/reviews/avatar_emma.jpg', 'TripAdvisor',
        true, CURRENT_TIMESTAMP
    ),
    (
        'rev_6', 'Robert Davis', 'Chicago, USA 🇺🇸', 'Paris City Center → Champagne Region Tour', 5,
        'Executive business class service at its best',
        'Executive business class service at its best. Spotless Mercedes van, polite driver, and complete peace of mind throughout our Paris travels.',
        '/images/reviews/review_business_client.jpg', '/images/reviews/avatar_david.jpg', 'Google Review',
        true, CURRENT_TIMESTAMP
    )
ON CONFLICT ("id") DO UPDATE SET
    "authorName" = EXCLUDED."authorName",
    "location" = EXCLUDED."location",
    "routeText" = EXCLUDED."routeText",
    "rating" = EXCLUDED."rating",
    "title" = EXCLUDED."title",
    "comment" = EXCLUDED."comment",
    "imageUrl" = EXCLUDED."imageUrl",
    "authorAvatar" = EXCLUDED."authorAvatar",
    "source" = EXCLUDED."source",
    "isPublished" = EXCLUDED."isPublished";


-- -----------------------------------------------------------------------------
-- 5. Insert Default System Settings (Add-ons, Hero Slides, Intervals, API URLs)
-- -----------------------------------------------------------------------------
INSERT INTO "SystemSetting" ("id", "key", "value", "group", "label", "isSecret", "createdAt", "updatedAt")
VALUES
    (
        'set_addons',
        'BOOKING_ADDONS',
        '[{"id":"tv_on_board","title":"TV on Board","description":"In-vehicle high-definition display with streaming entertainment & YouTube during your journey.","priceEur":20,"icon":"tv","isActive":true},{"id":"pet_friendly","title":"Pet on Board","description":"Pet-friendly transfer with vehicle sanitized and prepared for your furry companion.","priceEur":20,"icon":"paw","isActive":true},{"id":"champagne_bottle","title":"Chilled Champagne & Refreshments","description":"Bottle of premium French champagne served chilled with glassware and cold mineral waters.","priceEur":45,"icon":"wine","isActive":true},{"id":"extra_wait_time","title":"Extra Waiting Time (Up to 1 hr)","description":"Additional 60 minutes of flexible chauffeur standby beyond the standard 60-minute airport grace period.","priceEur":30,"icon":"clock","isActive":true},{"id":"vip_meet_greet","title":"VIP Chauffeur Meet & Luggage Porter","description":"Personal chauffeur meets you inside the terminal with an iPad name board and assists with all heavy bags.","priceEur":15,"icon":"sparkles","isActive":true}]',
        'BOOKING',
        'Configurable Booking Addons',
        false,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'set_hero_slides',
        'HOMEPAGE_HERO_SLIDES',
        '[{"id":"paris","src":"/images/france_transfer_hero.jpg","alt":"Paris Airport & City Center Luxury Chauffeur Transfer","title":"Paris Airports & City Center","badge":"CDG • Orly • City Hotels","isActive":true},{"id":"disney","src":"/images/destinations/disneyland_paris.jpg","alt":"Disneyland Paris Family Shuttle Transfer","title":"Disneyland Paris Direct Transfers","badge":"All Disney Hotels & Parks","isActive":true},{"id":"meet-greet","src":"/images/meet_greet_driver.jpg","alt":"VIP Airport Meet and Greet Chauffeur at Arrival Gate","title":"Terminal VIP Meet & Greet","badge":"Flight Tracking • Name Board","isActive":true},{"id":"versailles","src":"/images/destinations/versailles_palace.jpg","alt":"Palace of Versailles and Excursion Transfers","title":"Versailles & Day Excursions","badge":"Private Tours & Historic Castles","isActive":true}]',
        'HOMEPAGE',
        'Homepage Hero Slideshow',
        false,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'set_hero_interval',
        'HOMEPAGE_HERO_INTERVAL',
        '5.5',
        'HOMEPAGE',
        'Slideshow Rotation Interval (seconds)',
        false,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'set_tripadvisor_url',
        'TRIPADVISOR_URL',
        'https://www.tripadvisor.com',
        'REVIEWS',
        'TripAdvisor Profile URL',
        false,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    (
        'set_google_reviews_url',
        'GOOGLE_REVIEWS_URL',
        'https://maps.app.goo.gl/DwYGzJ9yDqszXAPW7',
        'REVIEWS',
        'Google Maps Reviews URL',
        false,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ),
    ('set_min_sedan', 'MIN_FARE_SEDAN', '60', 'PRICING', 'Sedan Minimum Floor Fare', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_min_ecovan', 'MIN_FARE_ECONOMY_VAN', '80', 'PRICING', 'Economy Van Minimum Floor Fare', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_min_bizvan', 'MIN_FARE_BUSINESS_VAN', '110', 'PRICING', 'Business Van Minimum Floor Fare', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_min_minibus', 'MIN_FARE_MINIBUS', '160', 'PRICING', 'Minibus Minimum Floor Fare', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_rate_sedan', 'RATE_PER_KM_SEDAN', '2.2', 'PRICING', 'Sedan Rate Per Km', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_rate_ecovan', 'RATE_PER_KM_ECONOMY_VAN', '2.9', 'PRICING', 'Economy Van Rate Per Km', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_rate_bizvan', 'RATE_PER_KM_BUSINESS_VAN', '3.8', 'PRICING', 'Business Van Rate Per Km', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_rate_minibus', 'RATE_PER_KM_MINIBUS', '5.0', 'PRICING', 'Minibus Rate Per Km', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_base_fee', 'BASE_BOOKING_FEE', '0', 'PRICING', 'Base Dispatch Booking Fee', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('set_paris_min', 'PARIS_INTRAMUROS_MIN_FARE', '65', 'PRICING', 'Paris Intra-Muros Minimum Fare', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- -----------------------------------------------------------------------------
-- 8. Dedicated Tables: Coupon, BlogPost, BlogComment
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "Coupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "discountType" TEXT NOT NULL DEFAULT 'PERCENTAGE',
    "discountValue" DOUBLE PRECISION NOT NULL,
    "minOrderEur" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Coupon_code_key" ON "Coupon"("code");

CREATE TABLE IF NOT EXISTS "BlogPost" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Disneyland Paris',
    "excerpt" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "coverImageUrl" TEXT,
    "mediaItems" TEXT NOT NULL DEFAULT '[]',
    "authorName" TEXT NOT NULL DEFAULT 'FranceGo Editorial',
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metaTitle" TEXT,
    "metaDescription" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogPost_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BlogPost_slug_key" ON "BlogPost"("slug");
CREATE INDEX IF NOT EXISTS "BlogPost_isPublished_publishedAt_idx" ON "BlogPost"("isPublished", "publishedAt");
CREATE INDEX IF NOT EXISTS "BlogPost_category_idx" ON "BlogPost"("category");

CREATE TABLE IF NOT EXISTS "BlogComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "authorEmail" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "isEdited" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BlogComment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BlogComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "BlogComment_postId_idx" ON "BlogComment"("postId");
CREATE INDEX IF NOT EXISTS "BlogComment_status_idx" ON "BlogComment"("status");

-- Commit transaction
COMMIT;
