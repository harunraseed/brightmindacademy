-- Optional demo data so you can explore the app right away.
-- Run in the SQL Editor AFTER 0001_init.sql. Delete these students later
-- from the Students page (deleting a student removes their classes/fees).

select public.save_student_with_schedules(
  '{"full_name":"Aarav Sharma","grade":"10th","board":"CBSE","subjects":["Mathematics","Science"],
    "city_location":"Pune","timezone":"Asia/Kolkata","student_phone":"9876543210","parent_phone":"9876500001",
    "gmeet_link":"https://meet.google.com/abc-defg-hij","fee_type":"monthly","fee_amount":3500,"status":"active",
    "notes":"Needs extra practice on trigonometry."}',
  '[{"day_of_week":1,"start_time":"17:00","duration_minutes":60,"subject":"Mathematics"},
    {"day_of_week":4,"start_time":"17:00","duration_minutes":60,"subject":"Science"}]'
);

select public.save_student_with_schedules(
  '{"full_name":"Diya Iyer","grade":"11th","board":"ICSE","subjects":["Physics","Chemistry"],
    "city_location":"Chennai","timezone":"Asia/Kolkata","student_phone":"9123456780","parent_phone":"9123400002",
    "gmeet_link":"https://meet.google.com/klm-nopq-rst","fee_type":"per_session","fee_amount":600,"status":"active"}',
  '[{"day_of_week":2,"start_time":"18:30","duration_minutes":90,"subject":"Physics"},
    {"day_of_week":6,"start_time":"10:00","duration_minutes":90,"subject":"Chemistry"}]'
);

select public.save_student_with_schedules(
  '{"full_name":"Kabir Mehta","grade":"12th","board":"CBSE","subjects":["Mathematics","Physics"],
    "city_location":"Dubai","timezone":"Asia/Dubai","student_phone":"971501234567","parent_phone":"971501230003",
    "gmeet_link":"https://meet.google.com/uvw-xyza-bcd","fee_type":"monthly","fee_amount":6000,"status":"active",
    "notes":"Board exams in March. JEE aspirant."}',
  '[{"day_of_week":1,"start_time":"19:30","duration_minutes":90,"subject":"Mathematics"},
    {"day_of_week":3,"start_time":"19:30","duration_minutes":90,"subject":"Physics"},
    {"day_of_week":5,"start_time":"19:30","duration_minutes":60,"subject":"Mathematics"}]'
);

select public.save_student_with_schedules(
  '{"full_name":"Ananya Reddy","grade":"12th","board":"State","subjects":["Biology","Chemistry"],
    "city_location":"Hyderabad","timezone":"Asia/Kolkata","student_phone":"9988776655","parent_phone":"9988700004",
    "gmeet_link":"https://meet.google.com/efg-hijk-lmn","fee_type":"monthly","fee_amount":5000,"status":"active"}',
  '[{"day_of_week":0,"start_time":"11:00","duration_minutes":120,"subject":"Biology"},
    {"day_of_week":3,"start_time":"16:00","duration_minutes":60,"subject":"Chemistry"}]'
);

select public.generate_monthly_fees(date_trunc('month', now() at time zone 'Asia/Kolkata')::date);
