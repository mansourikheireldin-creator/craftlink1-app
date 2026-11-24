-- Reference data for craftsman onboarding. Idempotent: re-running leaves existing rows as they are.
-- Crafts: the v1 categories (AR/FR/EN). "other" lets a craftsman type their own craft name.
INSERT INTO "crafts" ("slug", "name_ar", "name_fr", "name_en", "sort_order") VALUES
	('plumber', 'سباك', 'Plombier', 'Plumber', 1),
	('electrician', 'كهربائي', 'Électricien', 'Electrician', 2),
	('painter', 'دهان', 'Peintre', 'Painter', 3),
	('carpenter', 'نجار', 'Menuisier', 'Carpenter', 4),
	('mason', 'بناء', 'Maçon', 'Mason', 5),
	('tiler', 'بلاط', 'Carreleur', 'Tiler', 6),
	('hvac', 'تبريد وتكييف', 'Froid et climatisation', 'Refrigeration & AC', 7),
	('blacksmith', 'حداد', 'Ferronnier', 'Blacksmith', 8),
	('aluminium', 'ألمنيوم', 'Menuiserie aluminium', 'Aluminium works', 9),
	('plasterer', 'جبس', 'Plâtrier', 'Plasterer', 10),
	('appliance_repair', 'تصليح أجهزة', 'Réparation d''appareils', 'Appliance repair', 11),
	('other', 'أخرى', 'Autre', 'Other', 99)
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
-- The 32 communes of Boumerdès wilaya (code 35), per the 1984 administrative division.
INSERT INTO "communes" ("slug", "wilaya_code", "name_ar", "name_fr") VALUES
	('boumerdes', 35, 'بومرداس', 'Boumerdès'),
	('boudouaou', 35, 'بودواو', 'Boudouaou'),
	('afir', 35, 'أعفير', 'Afir'),
	('bordj-menaiel', 35, 'برج منايل', 'Bordj Menaïel'),
	('baghlia', 35, 'بغلية', 'Baghlia'),
	('sidi-daoud', 35, 'سيدي داود', 'Sidi Daoud'),
	('naciria', 35, 'الناصرية', 'Naciria'),
	('djinet', 35, 'جنات', 'Djinet'),
	('isser', 35, 'يسر', 'Isser'),
	('zemmouri', 35, 'زموري', 'Zemmouri'),
	('si-mustapha', 35, 'سي مصطفى', 'Si Mustapha'),
	('tidjelabine', 35, 'تيجلابين', 'Tidjelabine'),
	('chabet-el-ameur', 35, 'شعبة العامر', 'Chabet El Ameur'),
	('thenia', 35, 'الثنية', 'Thenia'),
	('timezrit', 35, 'تيمزريت', 'Timezrit'),
	('corso', 35, 'قورصو', 'Corso'),
	('ouled-moussa', 35, 'أولاد موسى', 'Ouled Moussa'),
	('larbatache', 35, 'الأربعطاش', 'Larbatache'),
	('bouzegza-keddara', 35, 'بوزقزة قدارة', 'Bouzegza Keddara'),
	('taourga', 35, 'تاورقة', 'Taourga'),
	('ouled-aissa', 35, 'أولاد عيسى', 'Ouled Aïssa'),
	('ben-choud', 35, 'بن شود', 'Ben Choud'),
	('dellys', 35, 'دلس', 'Dellys'),
	('ammal', 35, 'عمال', 'Ammal'),
	('beni-amrane', 35, 'بني عمران', 'Beni Amrane'),
	('souk-el-had', 35, 'سوق الحد', 'Souk El Had'),
	('boudouaou-el-bahri', 35, 'بودواو البحري', 'Boudouaou El Bahri'),
	('ouled-hedadj', 35, 'أولاد هداج', 'Ouled Hedadj'),
	('leghata', 35, 'لقاطة', 'Leghata'),
	('hammedi', 35, 'حمادي', 'Hammedi'),
	('khemis-el-khechna', 35, 'خميس الخشنة', 'Khemis El Khechna'),
	('el-kharrouba', 35, 'الخروبة', 'El Kharrouba')
ON CONFLICT ("slug") DO NOTHING;
