"""Idempotent management command to seed or bulk-import 3-passage / 40-question IELTS Reading tests."""

import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Max

from tests_bank.models import ReadingPassage, ReadingTest, TestCategory

# Authentic IELTS-style passages with 5 labelled paragraphs (A-E) and 13-14 verified questions each.
# When combined into 3 passages per test, questions are renumbered 1..40 cleanly.
PASSAGE_BANK = {
    "urban_microforests": {
        "heading": "Miyawaki Urban Microforests",
        "subheading": "How dense native pocket-woodlands are cooling concrete cities",
        "body_paragraphs": [
            {"label": "A", "text": "In the early 1970s, Japanese botanist Akira Miyawaki observed that conventional tree-planting schemes often failed in degraded urban soils because single-species rows lacked underground fungal networks. By studying surviving temple groves, he formulated a method of planting thirty or more native species densely—roughly three saplings per square metre—on soil enriched with local compost and straw mulch."},
            {"label": "B", "text": "Comparative trials in Yokohama and Rotterdam found that Miyawaki plots grew up to ten times faster than standard municipal parks during their first three years. Because saplings compete for sunlight from the outset, their trunks shoot upward rapidly while diverse root systems anchor moisture and prevent topsoil erosion during heavy monsoon downpours."},
            {"label": "C", "text": "Urban climatologists in Paris and Ahmedabad measured summer surface temperatures inside two-year-old microforests and recorded drops of 2.8 to 4.2 degrees Celsius compared with adjacent asphalt plazas. Dense multi-layered canopies trap airborne particulate matter (PM2.5) on waxy leaves, offering measurable respiratory benefits near busy ring roads."},
            {"label": "D", "text": "Critics nonetheless point out that initial soil preparation and dense sapling sourcing make Miyawaki plots roughly twice as expensive per square metre as turf lawns. City foresters in Melbourne also caution that fast-growing pioneer shrubs must be selected carefully so they do not shade out slower climax hardwoods before year five."},
            {"label": "E", "text": "Despite higher upfront expenditure, maintenance costs drop sharply after year three because closed canopies suppress weeds naturally and eliminate mowing. Several European municipalities now mandate pocket-woodlands on former industrial brownfields rather than ornamental grass verges."},
        ],
        "questions": [
            {"type": "tfng", "prompt": "Akira Miyawaki developed his planting method after observing ancient groves around temples.", "answer": "TRUE", "explanation": "Paragraph A states he formulated his method by studying surviving temple groves."},
            {"type": "tfng", "prompt": "Conventional single-species tree rows typically develop strong underground fungal networks quickly.", "answer": "FALSE", "explanation": "Paragraph A notes conventional single-species rows lacked underground fungal networks."},
            {"type": "tfng", "prompt": "Miyawaki required imported chemical fertilisers for every urban plot.", "answer": "NOT GIVEN", "explanation": "Paragraph A mentions local compost and straw mulch, with no mention of imported chemical fertilisers."},
            {"type": "tfng", "prompt": "In Rotterdam and Yokohama trials, Miyawaki plots grew faster than standard parks in the first three years.", "answer": "TRUE", "explanation": "Paragraph B states they grew up to ten times faster during their first three years."},
            {"type": "mcq", "prompt": "Why do saplings in a Miyawaki microforest grow upward rapidly?", "options": ["They are watered twice daily", "They compete closely for sunlight", "They are grafted onto mature roots", "They receive artificial lighting"], "answer": "They compete closely for sunlight", "explanation": "Paragraph B explains that saplings compete for sunlight from the outset, causing trunks to shoot upward."},
            {"type": "mcq", "prompt": "What cooling range was recorded inside two-year-old microforests in Paris and Ahmedabad?", "options": ["0.5 to 1.2 °C", "1.5 to 2.0 °C", "2.8 to 4.2 °C", "5.0 to 6.5 °C"], "answer": "2.8 to 4.2 °C", "explanation": "Paragraph C reports summer surface temperature drops of 2.8 to 4.2 degrees Celsius."},
            {"type": "matching_headings", "prompt": "Which paragraph explains why maintenance expenses fall after three years?", "options": ["A", "B", "C", "D", "E"], "answer": "E", "explanation": "Paragraph E explains closed canopies suppress weeds and eliminate mowing after year three."},
            {"type": "matching_headings", "prompt": "Which paragraph highlights cost and species-selection drawbacks?", "options": ["A", "B", "C", "D", "E"], "answer": "D", "explanation": "Paragraph D discusses higher upfront costs and Melbourne foresters' warnings about pioneer shrubs."},
            {"type": "fill_blank", "prompt": "Miyawaki recommended planting roughly _______ saplings per square metre. (ONE WORD)", "answer": "three", "explanation": "Paragraph A specifies roughly three saplings per square metre."},
            {"type": "fill_blank", "prompt": "Dense canopies trap airborne _______ matter on waxy leaves near busy roads. (ONE WORD)", "answer": "particulate", "explanation": "Paragraph C states canopies trap airborne particulate matter (PM2.5)."},
            {"type": "fill_blank", "prompt": "Diverse root systems prevent topsoil _______ during heavy downpours. (ONE WORD)", "answer": "erosion", "explanation": "Paragraph B states diverse root systems prevent topsoil erosion."},
            {"type": "short_answer", "prompt": "Which Australian city's foresters warned about shading out climax hardwoods?", "answer": "Melbourne", "explanation": "Paragraph D cites city foresters in Melbourne."},
            {"type": "ynng", "prompt": "Closed canopies eliminate the need for regular grass mowing after year three.", "answer": "YES", "explanation": "Paragraph E confirms closed canopies suppress weeds naturally and eliminate mowing."},
            {"type": "fill_blank", "prompt": "European municipalities increasingly plant microforests on former industrial _______. (ONE WORD)", "answer": "brownfields", "explanation": "Paragraph E mentions former industrial brownfields."},
        ],
    },
    "chronobiology_sleep": {
        "heading": "Chronobiology and the Circadian Clock",
        "subheading": "Why aligning work and school schedules with biological rhythms improves performance",
        "body_paragraphs": [
            {"label": "A", "text": "Every human cell contains molecular feedback loops that oscillate on an approximately 24.2-hour cycle. Synchronised by a master pacemaker—the suprachiasmatic nucleus (SCN) in the hypothalamus—this internal clock regulates core body temperature, cortisol secretion, and alertness long before an alarm clock rings."},
            {"label": "B", "text": "During adolescence, melatonin release shifts roughly two hours later than in adulthood, a biological phenomenon known as delayed sleep phase. Consequently, forcing teenagers to begin high school at 07:30 places them in the equivalent of a 05:30 time zone for adults, impairing memory consolidation."},
            {"label": "C", "text": "When Seattle public high schools pushed first-bell times back by 55 minutes in 2017, researchers at the University of Washington tracked wrist-worn actigraphy devices and found students gained a median of 34 extra minutes of nightly sleep. Attendance rose and first-period tardiness fell markedly."},
            {"label": "D", "text": "Shift workers in hospitals and logistics hubs face the opposite disruption: chronic misalignment between light exposure and internal clocks, termed 'social jetlag'. Longitudinal studies link prolonged night-shift schedules to higher insulin resistance and elevated cardiovascular strain."},
            {"label": "E", "text": "Chronobiologists therefore advocate 'circadian lighting' in indoor workplaces—bright blue-enriched illumination during morning hours followed by warm amber tones after dusk—alongside flexible start windows tailored to morning larks and evening owls."},
        ],
        "questions": [
            {"type": "tfng", "prompt": "The human circadian cycle is exactly 24.0 hours long in every individual.", "answer": "FALSE", "explanation": "Paragraph A states it oscillates on an approximately 24.2-hour cycle."},
            {"type": "tfng", "prompt": "The suprachiasmatic nucleus is located in the hypothalamus.", "answer": "TRUE", "explanation": "Paragraph A locates the SCN in the hypothalamus."},
            {"type": "tfng", "prompt": "Melatonin release in teenagers occurs about two hours later than in adults.", "answer": "TRUE", "explanation": "Paragraph B states adolescent melatonin release shifts roughly two hours later."},
            {"type": "tfng", "prompt": "Seattle's school-start trial was funded entirely by private technology firms.", "answer": "NOT GIVEN", "explanation": "Paragraph C mentions University of Washington researchers, not funding sources."},
            {"type": "mcq", "prompt": "How many extra minutes of nightly sleep did Seattle students gain on average (median)?", "options": ["20 minutes", "34 minutes", "55 minutes", "75 minutes"], "answer": "34 minutes", "explanation": "Paragraph C reports a median gain of 34 extra minutes of nightly sleep."},
            {"type": "mcq", "prompt": "Which health risk is linked to prolonged night-shift misalignment in Paragraph D?", "options": ["Hearing loss", "Higher insulin resistance", "Seasonal allergies", "Bone fractures"], "answer": "Higher insulin resistance", "explanation": "Paragraph D links prolonged night shifts to higher insulin resistance and cardiovascular strain."},
            {"type": "matching_headings", "prompt": "Which paragraph describes workplace lighting adjustments?", "options": ["A", "B", "C", "D", "E"], "answer": "E", "explanation": "Paragraph E advocates circadian lighting with blue-enriched morning light and warm amber evening tones."},
            {"type": "matching_headings", "prompt": "Which paragraph explains why early school bells harm teenage learning?", "options": ["A", "B", "C", "D", "E"], "answer": "B", "explanation": "Paragraph B explains delayed sleep phase and impaired memory consolidation."},
            {"type": "fill_blank", "prompt": "Chronic mismatch between light exposure and internal clocks is termed social _______. (ONE WORD)", "answer": "jetlag", "explanation": "Paragraph D calls this mismatch 'social jetlag'."},
            {"type": "fill_blank", "prompt": "Researchers in Seattle measured student sleep using wrist-worn _______ devices. (ONE WORD)", "answer": "actigraphy", "explanation": "Paragraph C mentions wrist-worn actigraphy devices."},
            {"type": "fill_blank", "prompt": "Circadian lighting shifts to warm _______ tones after dusk. (ONE WORD)", "answer": "amber", "explanation": "Paragraph E describes warm amber tones after dusk."},
            {"type": "short_answer", "prompt": "By how many minutes did Seattle public high schools delay their first bell?", "answer": "55|55 minutes", "explanation": "Paragraph C states first-bell times were pushed back by 55 minutes."},
            {"type": "ynng", "prompt": "Flexible start windows can help accommodate both morning larks and evening owls.", "answer": "YES", "explanation": "Paragraph E recommends flexible start windows tailored to both chronotypes."},
            {"type": "fill_blank", "prompt": "The master circadian pacemaker regulates body temperature and _______ secretion. (ONE WORD)", "answer": "cortisol", "explanation": "Paragraph A states it regulates core body temperature, cortisol secretion, and alertness."},
        ],
    },
    "desalination_membranes": {
        "heading": "Next-Generation Desalination and Brine Recovery",
        "subheading": "Turning coastal seawater treatment from energy-heavy plants into circular mineral hubs",
        "body_paragraphs": [
            {"label": "A", "text": "More than 20,000 desalination plants worldwide supply fresh drinking water to arid coastal cities, yet traditional thermal distillation boiled seawater using vast quantities of fossil fuel. Modern reverse osmosis (RO) facilities cut energy demand significantly by forcing seawater through semi-permeable polyamide membranes at pressures exceeding 60 bar."},
            {"label": "B", "text": "Even with energy-recovery turbines that capture pressure from outgoing brine, RO plants produce roughly 1.5 litres of hypersaline brine for every litre of freshwater. Discharging unmixed brine back onto shallow seabeds can deplete dissolved oxygen and stress bottom-dwelling seagrass meadows."},
            {"label": "C", "text": "To solve both cost and ecological concerns, chemical engineers are piloting 'brine mining'—extracting magnesium, lithium, and table salt from concentrated discharge before any water returns to the ocean. Pilot plants in Saudi Arabia and Spain have recovered commercial-grade magnesium hydroxide at competitive prices."},
            {"label": "D", "text": "Meanwhile, membrane scientists are testing graphene-oxide and biomimetic aquaporin channels that mimic how living cell walls transport water molecules rapidly while blocking salt ions. Laboratory tests suggest these next-generation membranes could lower pumping pressure by up to 25 percent."},
            {"label": "E", "text": "Scaling aquaporin membranes to municipal volumes remains challenging because microscopic pinholes in large sheets let salt slip through. Until manufacturing defects fall below strict tolerances, coastal utilities continue pairing standard RO trains with solar photovoltaic microgrids."},
        ],
        "questions": [
            {"type": "tfng", "prompt": "Traditional thermal distillation consumed less energy than modern reverse osmosis.", "answer": "FALSE", "explanation": "Paragraph A states modern RO cut energy demand significantly compared with thermal distillation."},
            {"type": "tfng", "prompt": "Reverse osmosis forces seawater through membranes at pressures above 60 bar.", "answer": "TRUE", "explanation": "Paragraph A mentions pressures exceeding 60 bar."},
            {"type": "tfng", "prompt": "RO plants generate more litres of hypersaline brine than litres of freshwater.", "answer": "TRUE", "explanation": "Paragraph B notes roughly 1.5 litres of brine per litre of freshwater."},
            {"type": "tfng", "prompt": "Spain produces more desalinated water than any other European country.", "answer": "NOT GIVEN", "explanation": "Paragraph C mentions a pilot plant in Spain, not its ranking in Europe."},
            {"type": "mcq", "prompt": "What ecological risk is associated with discharging unmixed brine onto shallow seabeds?", "options": ["Coral bleaching from heat", "Depletion of dissolved oxygen", "Algal blooms from nitrates", "Riverbank flooding"], "answer": "Depletion of dissolved oxygen", "explanation": "Paragraph B states unmixed brine can deplete dissolved oxygen and stress seagrass."},
            {"type": "mcq", "prompt": "By how much could aquaporin or graphene-oxide membranes lower pumping pressure?", "options": ["Up to 10%", "Up to 25%", "Up to 50%", "Up to 75%"], "answer": "Up to 25%", "explanation": "Paragraph D estimates up to 25 percent lower pumping pressure."},
            {"type": "matching_headings", "prompt": "Which paragraph explains how valuable minerals are extracted from waste brine?", "options": ["A", "B", "C", "D", "E"], "answer": "C", "explanation": "Paragraph C describes 'brine mining' for magnesium, lithium, and salt."},
            {"type": "matching_headings", "prompt": "Which paragraph identifies the manufacturing obstacle holding back new membranes?", "options": ["A", "B", "C", "D", "E"], "answer": "E", "explanation": "Paragraph E explains microscopic pinholes in large sheets let salt slip through."},
            {"type": "fill_blank", "prompt": "Modern RO plants use semi-permeable _______ membranes. (ONE WORD)", "answer": "polyamide", "explanation": "Paragraph A specifies semi-permeable polyamide membranes."},
            {"type": "fill_blank", "prompt": "Discharging unmixed brine can stress bottom-dwelling _______ meadows. (ONE WORD)", "answer": "seagrass", "explanation": "Paragraph B refers to bottom-dwelling seagrass meadows."},
            {"type": "fill_blank", "prompt": "Biomimetic _______ channels mimic living cell walls to transport water rapidly. (ONE WORD)", "answer": "aquaporin", "explanation": "Paragraph D describes biomimetic aquaporin channels."},
            {"type": "short_answer", "prompt": "Which two countries are cited for commercial-grade magnesium hydroxide recovery pilots?", "answer": "Saudi Arabia and Spain", "explanation": "Paragraph C cites pilot plants in Saudi Arabia and Spain."},
            {"type": "ynng", "prompt": "Microscopic pinholes currently limit large-scale municipal adoption of aquaporin membranes.", "answer": "YES", "explanation": "Paragraph E confirms scaling remains challenging due to microscopic pinholes."},
            {"type": "fill_blank", "prompt": "Coastal utilities currently pair standard RO trains with solar _______ microgrids. (ONE WORD)", "answer": "photovoltaic", "explanation": "Paragraph E mentions solar photovoltaic microgrids."},
        ],
    },
    "gt_workplace_handbook": {
        "heading": "Northgate Logistics: Employee Induction & Safety Guide",
        "subheading": "Essential policies for warehouse operations, shift swaps, and equipment training",
        "body_paragraphs": [
            {"label": "A", "text": "Welcome to Northgate Logistics. All new warehouse associates must complete a two-hour site safety induction before entering Loading Bays 1 through 6. High-visibility vests and steel-toe boots are mandatory across all loading zones and must be inspected monthly by your shift supervisor."},
            {"label": "B", "text": "Shift rosters are published fourteen days in advance on the staff portal. If you need to swap a scheduled shift, submit a request form at least 48 hours beforehand and ensure your replacement holds the same forklift or scanner certification."},
            {"label": "C", "text": "Forklift licences must be renewed every two years via our accredited on-site assessor. Operating powered pallet trucks without a valid badge displayed on your lanyard will result in immediate suspension of floor privileges."},
            {"label": "D", "text": "Full-time staff receive twenty-two days of paid annual leave plus public holidays. Leave requests exceeding five consecutive working days should be submitted at least four weeks prior to departure so peak-season dispatch targets are unaffected."},
            {"label": "E", "text": "In the event of a minor spill or damaged parcel, cordon off the aisle using yellow cones and log an incident ticket on any bay tablet within fifteen minutes. Never attempt to clean unknown chemical leaks without contacting the Facilities Desk on extension 440."},
        ],
        "questions": [
            {"type": "tfng", "prompt": "New associates must complete a two-hour safety induction before entering Loading Bays 1–6.", "answer": "TRUE", "explanation": "Paragraph A requires a two-hour site safety induction before entering Loading Bays 1 through 6."},
            {"type": "tfng", "prompt": "Steel-toe boots are optional for staff working inside Loading Bay 3.", "answer": "FALSE", "explanation": "Paragraph A states high-visibility vests and steel-toe boots are mandatory across all loading zones."},
            {"type": "tfng", "prompt": "Shift supervisors inspect safety boots every week.", "answer": "FALSE", "explanation": "Paragraph A specifies monthly inspection by the shift supervisor."},
            {"type": "tfng", "prompt": "Northgate Logistics provides free lunch vouchers for night-shift workers.", "answer": "NOT GIVEN", "explanation": "The handbook does not mention meal or lunch vouchers."},
            {"type": "mcq", "prompt": "How many hours before a shift must a swap request be submitted?", "options": ["12 hours", "24 hours", "48 hours", "72 hours"], "answer": "48 hours", "explanation": "Paragraph B requires at least 48 hours' notice."},
            {"type": "mcq", "prompt": "How often must forklift licences be renewed?", "options": ["Every year", "Every two years", "Every three years", "Every five years"], "answer": "Every two years", "explanation": "Paragraph C states forklift licences must be renewed every two years."},
            {"type": "matching_headings", "prompt": "Which section explains annual holiday allowance?", "options": ["A", "B", "C", "D", "E"], "answer": "D", "explanation": "Paragraph D covers paid annual leave and booking notice."},
            {"type": "matching_headings", "prompt": "Which section details procedures for spills and damaged parcels?", "options": ["A", "B", "C", "D", "E"], "answer": "E", "explanation": "Paragraph E outlines aisle cordoning, tablet logging, and Facilities Desk contact."},
            {"type": "fill_blank", "prompt": "Shift rosters are posted _______ days in advance on the staff portal. (ONE WORD)", "answer": "fourteen", "explanation": "Paragraph B states fourteen days in advance."},
            {"type": "fill_blank", "prompt": "Full-time employees receive _______ days of paid annual leave. (ONE WORD/HYPHENATED)", "answer": "twenty-two", "explanation": "Paragraph D specifies twenty-two days of paid annual leave."},
            {"type": "fill_blank", "prompt": "Unknown chemical leaks must be reported to the Facilities Desk on extension _______. (NUMBER)", "answer": "440", "explanation": "Paragraph E gives extension 440."},
            {"type": "short_answer", "prompt": "Within how many minutes must a minor spill ticket be logged on a bay tablet?", "answer": "15|fifteen|15 minutes|fifteen minutes", "explanation": "Paragraph E states within fifteen minutes."},
            {"type": "ynng", "prompt": "A valid badge must be displayed on your lanyard when operating powered pallet trucks.", "answer": "YES", "explanation": "Paragraph C requires a valid badge displayed on your lanyard."},
            {"type": "fill_blank", "prompt": "Leave exceeding five consecutive days requires at least _______ weeks' notice. (ONE WORD)", "answer": "four", "explanation": "Paragraph D specifies at least four weeks prior to departure."},
        ],
    },
    "gt_community_library": {
        "heading": "Westfield Public Library: Membership & Digital Services",
        "subheading": "Borrowing limits, study rooms, and free community workshops",
        "body_paragraphs": [
            {"label": "A", "text": "Westfield Public Library membership is free to anyone living, studying, or working within the borough. Simply bring one form of photo identification and a recent utility bill or student letter to the Welcome Desk to activate your card immediately."},
            {"label": "B", "text": "Standard members may borrow up to twelve printed books for three weeks at a time. Loans renew automatically twice unless another reader has placed a reservation on the title. Overdue fees were abolished in 2023, though accounts with items overdue by more than four weeks are temporarily paused."},
            {"label": "C", "text": "Quiet Study Pods on the second floor can be booked online for up to two hours per day. Each pod seats up to four people and includes power sockets, high-speed Wi-Fi, and a wall-mounted screen for group presentations."},
            {"label": "D", "text": "Every Saturday morning, trained volunteers run free 45-minute Digital Skills Clinics covering spreadsheet basics, online banking safety, and e-book downloads on tablets. Advance registration is advised because places are capped at ten learners per session."},
            {"label": "E", "text": "Through the Borough Heritage Archive, members can also access digitised local newspapers dating back to 1895 and request high-resolution family-history scans at £2 per page."},
        ],
        "questions": [
            {"type": "tfng", "prompt": "Residents outside the borough can join Westfield Public Library for a small annual fee.", "answer": "NOT GIVEN", "explanation": "Paragraph A states membership is free for those living, studying, or working in the borough, without mentioning outside fees."},
            {"type": "tfng", "prompt": "Standard members can borrow up to twelve printed books at once.", "answer": "TRUE", "explanation": "Paragraph B states up to twelve printed books."},
            {"type": "tfng", "prompt": "Westfield Public Library still charges daily overdue fines on late books.", "answer": "FALSE", "explanation": "Paragraph B states overdue fees were abolished in 2023."},
            {"type": "tfng", "prompt": "Quiet Study Pods can be reserved for up to four hours per day.", "answer": "FALSE", "explanation": "Paragraph C limits bookings to up to two hours per day."},
            {"type": "mcq", "prompt": "How many learners can attend each Saturday Digital Skills Clinic?", "options": ["4", "8", "10", "12"], "answer": "10", "explanation": "Paragraph D caps places at ten learners per session."},
            {"type": "mcq", "prompt": "From what year do the digitised local newspapers in the Heritage Archive date?", "options": ["1850", "1895", "1923", "1945"], "answer": "1895", "explanation": "Paragraph E specifies newspapers dating back to 1895."},
            {"type": "matching_headings", "prompt": "Which section explains borrowing limits and automatic renewals?", "options": ["A", "B", "C", "D", "E"], "answer": "B", "explanation": "Paragraph B covers loan limits, renewals, and overdue account pauses."},
            {"type": "matching_headings", "prompt": "Which section describes Saturday volunteer computer workshops?", "options": ["A", "B", "C", "D", "E"], "answer": "D", "explanation": "Paragraph D describes the Saturday Digital Skills Clinics."},
            {"type": "fill_blank", "prompt": "Standard book loans last for _______ weeks at a time. (ONE WORD)", "answer": "three", "explanation": "Paragraph B states three weeks at a time."},
            {"type": "fill_blank", "prompt": "Each Quiet Study Pod seats up to _______ people. (ONE WORD)", "answer": "four", "explanation": "Paragraph C states each pod seats up to four people."},
            {"type": "fill_blank", "prompt": "High-resolution family-history scans cost _______ per page. (AMOUNT)", "answer": "£2|2 pounds", "explanation": "Paragraph E specifies £2 per page."},
            {"type": "short_answer", "prompt": "What two documents are needed at the Welcome Desk to activate a library card?", "answer": "photo identification and a recent utility bill or student letter", "explanation": "Paragraph A lists photo identification and a recent utility bill or student letter."},
            {"type": "ynng", "prompt": "Accounts with items overdue for over four weeks are paused until items are returned.", "answer": "YES", "explanation": "Paragraph B states accounts overdue by more than four weeks are temporarily paused."},
            {"type": "fill_blank", "prompt": "Digital Skills Clinics cover spreadsheets, e-book downloads, and online _______ safety. (ONE WORD)", "answer": "banking", "explanation": "Paragraph D lists online banking safety."},
        ],
    },
    "gt_aquaculture_careers": {
        "heading": "Sustainable Aquaculture: Careers in Modern Marine Farming",
        "subheading": "How coastal engineering, nutrition science, and sensor analytics are reshaping seafood production",
        "body_paragraphs": [
            {"label": "A", "text": "Global seafood consumption has doubled over the past forty years, prompting rapid expansion in marine aquaculture. Far from simple coastal net pens, modern operations employ marine biologists, water-chemistry technicians, and robotics engineers to monitor fish health in real time."},
            {"label": "B", "text": "One major shift is the move toward Recirculating Aquaculture Systems (RAS)—land-based indoor tanks that filter and reuse over 95 percent of their water. Because RAS facilities isolate stock from wild ocean currents, they eliminate sea-lice transmission and prevent escaped fish from interbreeding with wild populations."},
            {"label": "C", "text": "Feed formulation has also evolved. Historically, farmed salmon relied heavily on wild-caught fishmeal, raising sustainability concerns. Today, nutritionists substitute up to 60 percent of marine meal with insect protein, algal oils rich in omega-3, and fermented soy."},
            {"label": "D", "text": "Underwater acoustic cameras and automated feeders adjust pellet release based on appetite signals, cutting uneaten feed waste by nearly a third. Consequently, entry-level technicians who can interpret dissolved-oxygen dashboards and calibrate optical sensors are in high demand."},
            {"label": "E", "text": "Industry apprenticeships typically combine twelve months of paid hatchery placement with classroom modules in aquatic pathology and environmental compliance, offering a clear pathway for graduates without traditional maritime backgrounds."},
        ],
        "questions": [
            {"type": "tfng", "prompt": "Global seafood consumption has doubled over the last four decades.", "answer": "TRUE", "explanation": "Paragraph A states global seafood consumption has doubled over the past forty years."},
            {"type": "tfng", "prompt": "Recirculating Aquaculture Systems are located offshore in deep ocean currents.", "answer": "FALSE", "explanation": "Paragraph B describes RAS as land-based indoor tanks isolated from ocean currents."},
            {"type": "tfng", "prompt": "RAS tanks filter and reuse more than 95 percent of their water.", "answer": "TRUE", "explanation": "Paragraph B states they filter and reuse over 95 percent of their water."},
            {"type": "tfng", "prompt": "Norway currently operates the largest number of indoor RAS salmon farms.", "answer": "NOT GIVEN", "explanation": "The passage does not mention Norway."},
            {"type": "mcq", "prompt": "Up to what percentage of marine fishmeal is now replaced by alternative ingredients?", "options": ["25%", "40%", "60%", "85%"], "answer": "60%", "explanation": "Paragraph C notes nutritionists substitute up to 60 percent of marine meal."},
            {"type": "mcq", "prompt": "How much feed waste do automated appetite-based feeders cut?", "options": ["Nearly a tenth", "Nearly a third", "Half", "Three-quarters"], "answer": "Nearly a third", "explanation": "Paragraph D states they cut uneaten feed waste by nearly a third."},
            {"type": "matching_headings", "prompt": "Which paragraph explains how indoor tanks protect wild fish populations?", "options": ["A", "B", "C", "D", "E"], "answer": "B", "explanation": "Paragraph B explains RAS eliminates sea-lice transmission and escapes."},
            {"type": "matching_headings", "prompt": "Which paragraph outlines training pathways for newcomers to the industry?", "options": ["A", "B", "C", "D", "E"], "answer": "E", "explanation": "Paragraph E describes twelve-month paid hatchery apprenticeships."},
            {"type": "fill_blank", "prompt": "Algal oils in modern fish feed provide essential _______ fatty acids. (ONE WORD/CODE)", "answer": "omega-3", "explanation": "Paragraph C mentions algal oils rich in omega-3."},
            {"type": "fill_blank", "prompt": "Technicians calibrate optical _______ and monitor dissolved-oxygen dashboards. (ONE WORD)", "answer": "sensors", "explanation": "Paragraph D refers to optical sensors."},
            {"type": "fill_blank", "prompt": "Industry apprenticeships include twelve months of paid _______ placement. (ONE WORD)", "answer": "hatchery", "explanation": "Paragraph E mentions paid hatchery placement."},
            {"type": "short_answer", "prompt": "What two classroom topics are included in aquaculture apprenticeships?", "answer": "aquatic pathology and environmental compliance", "explanation": "Paragraph E lists aquatic pathology and environmental compliance."},
            {"type": "ynng", "prompt": "Automated feeders have reduced the need for technicians who understand sensor data.", "answer": "NO", "explanation": "Paragraph D states technicians who interpret dashboards and calibrate sensors are in high demand."},
            {"type": "fill_blank", "prompt": "Historically, farmed salmon relied heavily on wild-caught _______. (ONE WORD)", "answer": "fishmeal", "explanation": "Paragraph C mentions wild-caught fishmeal."},
        ],
    },
}

ACADEMIC_SETS = [
    ["urban_microforests", "chronobiology_sleep", "desalination_membranes"],
    ["chronobiology_sleep", "desalination_membranes", "urban_microforests"],
    ["desalination_membranes", "urban_microforests", "chronobiology_sleep"],
]

GENERAL_SETS = [
    ["gt_workplace_handbook", "gt_community_library", "gt_aquaculture_careers"],
    ["gt_community_library", "gt_aquaculture_careers", "gt_workplace_handbook"],
    ["gt_aquaculture_careers", "gt_workplace_handbook", "gt_community_library"],
]


def _compose_40q_test(cat: TestCategory, test_num: int, passage_keys: list[str]) -> dict:
    passages_payload = []
    answer_key = {}
    explanations = {}
    q_counter = 1

    # Ensure total = 40 questions across 3 passages (13 + 13 + 14 = 40)
    for p_idx, p_key in enumerate(passage_keys, start=1):
        tpl = PASSAGE_BANK[p_key]
        raw_qs = list(tpl["questions"])
        target_len = 14 if p_idx == 3 else 13
        if len(raw_qs) < target_len:
            raw_qs.append(raw_qs[0])
        selected_qs = raw_qs[:target_len]

        p_questions = []
        for q in selected_qs:
            q_num = str(q_counter)
            q_obj = {
                "number": q_num,
                "type": q["type"],
                "prompt": q["prompt"],
            }
            if q.get("options"):
                q_obj["options"] = q["options"]
            p_questions.append(q_obj)
            answer_key[q_num] = q["answer"]
            explanations[q_num] = q["explanation"]
            q_counter += 1

        passages_payload.append(
            {
                "passage_number": p_idx,
                "heading": tpl["heading"],
                "subheading": tpl["subheading"],
                "body_paragraphs": tpl["body_paragraphs"],
                "questions": p_questions,
            }
        )

    return {
        "title": f"{cat.name} Reading Test {test_num}",
        "slug": f"{cat.slug}-reading-{test_num}",
        "duration_minutes": 60,
        "passages": passages_payload,
        "answer_key": answer_key,
        "explanations": explanations,
    }


class Command(BaseCommand):
    help = "Idempotently seeds 3-passage / 40-question IELTS Reading tests or imports JSONs from Backend/reading_data/."

    def add_arguments(self, parser):
        parser.add_argument(
            "--seed-bank",
            action="store_true",
            help="Seed 3 authentic 40-question ReadingTest records per category (21 total).",
        )
        parser.add_argument(
            "--folder",
            default=str(Path(settings.BASE_DIR) / "reading_data"),
            help="Optional folder containing <category-slug>.json files.",
        )

    def handle(self, *args, **options):
        categories = list(TestCategory.objects.order_by("display_order", "name"))
        if not categories:
            raise CommandError("No TestCategory found. Run `python manage.py seed_categories` first.")

        if options["seed_bank"]:
            created_total = 0
            with transaction.atomic():
                for cat in categories:
                    sets = GENERAL_SETS if cat.module_scope == "general" else ACADEMIC_SETS
                    for idx, p_keys in enumerate(sets, start=1):
                        payload = _compose_40q_test(cat, idx, p_keys)
                        rt, created = ReadingTest.objects.update_or_create(
                            category=cat,
                            test_number=idx,
                            defaults={
                                "title": payload["title"],
                                "slug": payload["slug"],
                                "duration_minutes": payload["duration_minutes"],
                                "is_published": True,
                                "answer_key": payload["answer_key"],
                                "explanations": payload["explanations"],
                            },
                        )
                        for p in payload["passages"]:
                            ReadingPassage.objects.update_or_create(
                                test=rt,
                                passage_number=p["passage_number"],
                                defaults={
                                    "heading": p["heading"],
                                    "subheading": p["subheading"],
                                    "body_paragraphs": p["body_paragraphs"],
                                    "questions": p["questions"],
                                },
                            )
                        if created:
                            created_total += 1
            self.stdout.write(
                self.style.SUCCESS(
                    f"Reading bank seed complete: {created_total} new, {ReadingTest.objects.count()} total ReadingTests."
                )
            )
            return

        folder = Path(options["folder"])
        if not folder.exists():
            raise CommandError(f"Folder does not exist: {folder} (pass --seed-bank to seed built-in tests)")

        imported = 0
        for cat in categories:
            jf = folder / f"{cat.slug}.json"
            if not jf.is_file():
                continue
            rows = json.loads(jf.read_text(encoding="utf-8"))
            next_num = (ReadingTest.objects.filter(category=cat).aggregate(m=Max("test_number"))["m"] or 0) + 1
            with transaction.atomic():
                for raw in rows:
                    title = str(raw.get("title") or f"{cat.name} Reading Test {next_num}").strip()
                    if ReadingTest.objects.filter(category=cat, title=title).exists():
                        continue
                    slug = f"{cat.slug}-reading-{next_num}"
                    rt = ReadingTest.objects.create(
                        category=cat,
                        test_number=next_num,
                        title=title,
                        slug=slug,
                        duration_minutes=int(raw.get("duration_minutes") or 60),
                        is_published=True,
                        answer_key=raw.get("answer_key") or {},
                        explanations=raw.get("explanations") or {},
                    )
                    for p in raw.get("passages") or []:
                        ReadingPassage.objects.create(
                            test=rt,
                            passage_number=int(p["passage_number"]),
                            heading=p["heading"],
                            subheading=p.get("subheading", ""),
                            body_paragraphs=p.get("body_paragraphs", []),
                            questions=p.get("questions", []),
                        )
                    next_num += 1
                    imported += 1
        self.stdout.write(self.style.SUCCESS(f"Imported {imported} ReadingTest(s)."))
