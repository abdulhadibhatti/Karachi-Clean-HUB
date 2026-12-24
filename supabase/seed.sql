-- KARACHI CLEAN HUB - Optional Clearly-Labeled Sample Data for Hackathon Demo
-- All sample complaints are marked with `is_sample = true`.
-- Run only if you want historical demo records to showcase charts and AI analytics.

insert into public.karachi_areas (name, district, town) values
  ('Saddar', 'South', 'Saddar Town'),
  ('Clifton', 'South', 'Clifton Cantonment'),
  ('DHA Phase 6', 'South', 'Defence Housing Authority'),
  ('Lyari', 'South', 'Lyari Town'),
  ('Gulshan-e-Iqbal', 'East', 'Gulshan Town'),
  ('PECHS', 'East', 'Jamshed Town'),
  ('Bahadurabad', 'East', 'Jamshed Town'),
  ('Jamshed Town', 'East', 'Jamshed Town'),
  ('Korangi', 'Korangi', 'Korangi Town'),
  ('Landhi', 'Korangi', 'Landhi Town'),
  ('Shah Faisal', 'Korangi', 'Shah Faisal Town'),
  ('Malir', 'Malir', 'Malir Town'),
  ('North Nazimabad', 'Central', 'North Nazimabad Town'),
  ('Federal B Area', 'Central', 'Gulberg Town'),
  ('Nazimabad', 'Central', 'Liaquatabad Town'),
  ('Orangi Town', 'West', 'Orangi Town')
on conflict (name) do nothing;

insert into public.complaints (
  tracking_id, citizen_name, area, district, landmark, description,
  user_selected_category, official_category, official_urgency, official_department,
  status, ai_status, is_sample, created_at
) values
  ('KCH-SAMPLE-001', 'Bilal Ahmed', 'Saddar', 'South', 'Empress Market Gate 2', 'Large heap of mixed plastic bags, food scraps, and cardboard overflowing behind the vegetable stalls near Gate 2 for 3 days.', 'Mixed Waste', 'Mixed Waste', 'High', 'SSWMB South Zone Operations', 'pending_review', 'pending', true, now() - interval '2 hours'),
  ('KCH-SAMPLE-002', 'Ayesha Siddiqui', 'Gulshan-e-Iqbal', 'East', 'Block 13-D near Utility Store', 'Uncollected household garbage bins spilling onto the footpath after morning sweep. Stray dogs tearing open plastic waste bags.', 'Household', 'Household', 'High', 'SSWMB East Zone Operations', 'scheduled', 'pending', true, now() - interval '8 hours'),
  ('KCH-SAMPLE-003', 'Kamran Raza', 'Korangi', 'Korangi', 'Korangi No. 4 Market Lane', 'Repeated dumping of plastic bottles, packaging sheets, and shop wrappers next to the storm drain entrance.', 'Plastic', 'Plastic', 'High', 'SSWMB Korangi Zone & Storm Drain Cell', 'pending_review', 'pending', true, now() - interval '1 day'),
  ('KCH-SAMPLE-004', 'Sana Farooq', 'Clifton', 'South', 'Block 4 Sea View Parking', 'Weekend visitors left broken glass bottles, beverage cans, and plastic takeaway boxes along the walkway.', 'Glass', 'Glass', 'Medium', 'Clifton Cantonment Sanitation', 'in_progress', 'pending', true, now() - interval '1 day'),
  ('KCH-SAMPLE-005', 'Imran Qureshi', 'Lyari', 'South', 'Lee Market Chowk', 'Heavy organic market waste (rotten fruit, fish trimmings, wet leaves) producing strong odor near school gate.', 'Organic', 'Organic', 'High', 'SSWMB South Zone Operations', 'pending_review', 'pending', true, now() - interval '2 days'),
  ('KCH-SAMPLE-006', 'Hina Malik', 'North Nazimabad', 'Central', 'Block H KDA Chowrangi', 'Construction scraps mixed with rusted metal rods, old tins, and broken household packaging left beside the divider.', 'Metal', 'Metal', 'Medium', 'DMC Central / SSWMB Central', 'pending_review', 'pending', true, now() - interval '3 days'),
  ('KCH-SAMPLE-007', 'Faisal Mehmood', 'Saddar', 'South', 'Zainab Market Back Alley', 'Commercial paper cartons and plastic wrap piled next to the transformer blocking pedestrian access.', 'Paper', 'Paper', 'Medium', 'SSWMB South Zone Operations', 'under_review', 'pending', true, now() - interval '3 days'),
  ('KCH-SAMPLE-008', 'Zainab Noor', 'Gulshan-e-Iqbal', 'East', 'Block 10-A Service Road', 'Open dumping point keeps returning every two days even after collection; mostly household and mixed waste.', 'Mixed Waste', 'Mixed Waste', 'High', 'SSWMB East Zone Operations', 'pending_review', 'pending', true, now() - interval '4 days'),
  ('KCH-SAMPLE-009', 'Tariq Jamal', 'Korangi', 'Korangi', 'Landhi-Korangi Link Road', 'Industrial packaging scraps and plastic drums dumped along the greenbelt edge.', 'Plastic', 'Plastic', 'High', 'SSWMB Korangi Zone Operations', 'resolved', 'pending', true, now() - interval '5 days'),
  ('KCH-SAMPLE-010', 'Nadia Shah', 'PECHS', 'East', 'Block 2 Main Commercial', 'Overflowing communal skip with food waste and disposable paper boxes behind cafe row.', 'Organic', 'Organic', 'Medium', 'SSWMB East Zone Operations', 'scheduled', 'pending', true, now() - interval '5 days'),
  ('KCH-SAMPLE-011', 'Omar Sheikh', 'Saddar', 'South', 'Empress Market Side Street', 'Repeat dumping of rotten produce and wet cardboard crates near the same corner reported earlier this week.', 'Organic', 'Organic', 'High', 'SSWMB South Zone Operations', 'pending_review', 'pending', true, now() - interval '6 days'),
  ('KCH-SAMPLE-012', 'Maryam Khan', 'Orangi Town', 'West', 'Sector 11-1/2 Bus Stop', 'Household garbage bags blocking half the sidewalk near the bus shelter; irregular truck pickup reported.', 'Household', 'Household', 'High', 'SSWMB West Zone Operations', 'pending_review', 'pending', true, now() - interval '6 days')
on conflict (tracking_id) do nothing;
