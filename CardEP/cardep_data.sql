--
-- PostgreSQL database dump
--

\restrict z7C12wHo8T5aP1tf6bk3HPdGC4chcycgUWC1OdgWz0Xyb6PGFPKeT6Oc1L8ubSi

-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: card_progress; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.card_progress (
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    section_id uuid NOT NULL,
    card_id uuid NOT NULL,
    viewed boolean DEFAULT false NOT NULL,
    tested boolean DEFAULT false NOT NULL,
    correct_answers integer DEFAULT 0 NOT NULL,
    total_questions integer DEFAULT 0 NOT NULL,
    attempts_used integer DEFAULT 0 NOT NULL,
    completed boolean DEFAULT false NOT NULL,
    last_result_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.card_progress OWNER TO postgres;

--
-- Name: cards; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    section_id uuid NOT NULL,
    slug character varying(120) NOT NULL,
    title character varying(255) NOT NULL,
    theory text DEFAULT ''::text NOT NULL,
    questions_per_attempt integer DEFAULT 3 NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT cards_questions_per_attempt_check CHECK (((questions_per_attempt >= 1) AND (questions_per_attempt <= 100)))
);


ALTER TABLE public.cards OWNER TO postgres;

--
-- Name: courses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(120) NOT NULL,
    name character varying(255) NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    category character varying(120) DEFAULT 'общее'::character varying NOT NULL,
    image_url text,
    published boolean DEFAULT true NOT NULL,
    max_attempts integer DEFAULT 3 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT courses_max_attempts_check CHECK (((max_attempts >= 1) AND (max_attempts <= 20)))
);


ALTER TABLE public.courses OWNER TO postgres;

--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.enrollments (
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.enrollments OWNER TO postgres;

--
-- Name: question_options; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.question_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_id uuid NOT NULL,
    text text NOT NULL,
    is_correct boolean DEFAULT false NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.question_options OWNER TO postgres;

--
-- Name: questions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    card_id uuid NOT NULL,
    slug character varying(120) NOT NULL,
    question text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    question_type character varying(20) DEFAULT 'single_choice'::character varying NOT NULL,
    correct_text text,
    CONSTRAINT questions_question_type_check CHECK (((question_type)::text = ANY ((ARRAY['single_choice'::character varying, 'open_text'::character varying])::text[])))
);


ALTER TABLE public.questions OWNER TO postgres;

--
-- Name: sections; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    slug character varying(120) NOT NULL,
    name character varying(255) NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.sections OWNER TO postgres;

--
-- Name: test_attempts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.test_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    card_id uuid NOT NULL,
    test_session_id uuid,
    correct_answers integer NOT NULL,
    total_questions integer NOT NULL,
    score_percent integer NOT NULL,
    answers jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.test_attempts OWNER TO postgres;

--
-- Name: test_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.test_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    section_id uuid NOT NULL,
    card_id uuid NOT NULL,
    question_ids uuid[] NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    submitted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT test_sessions_question_ids_check CHECK ((cardinality(question_ids) > 0))
);


ALTER TABLE public.test_sessions OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    username character varying(64) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash text NOT NULL,
    role character varying(16) DEFAULT 'student'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['student'::character varying, 'teacher'::character varying, 'admin'::character varying])::text[])))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Data for Name: card_progress; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.card_progress (user_id, course_id, section_id, card_id, viewed, tested, correct_answers, total_questions, attempts_used, completed, last_result_at, updated_at) FROM stdin;
83362d01-2b91-4098-a939-7624615d2b8a	52573dc0-81ed-42c9-ade7-6af9321ba81a	796519c4-3cd0-45ce-9e88-f5550934eb73	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	t	t	2	2	1	t	2026-12-28 14:16:28.718151+00	2026-12-28 14:16:33.090926+00
f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	t	t	2	2	0	t	2026-12-28 14:18:29.826392+00	2026-12-28 14:18:29.826392+00
f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	6a17a92b-5b37-4dce-a069-d38459831526	t	t	2	2	0	t	2026-12-28 14:18:43.518839+00	2026-12-28 14:18:43.518839+00
f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	b33a9fa0-85bb-4089-8a37-a3564a2cac80	t	t	2	2	0	t	2026-12-28 14:18:57.431848+00	2026-12-28 14:18:57.431848+00
952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	57340cd3-e542-4707-a0e2-c42f3d9c454f	c4b736fd-102a-4222-a066-ff066fe44cfb	t	f	0	0	0	f	\N	2026-12-29 10:35:15.789379+00
aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	e457873d-3210-44e3-87ed-86c6e0fbfb8c	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	t	t	2	2	0	t	2026-12-29 10:36:48.878375+00	2026-12-29 10:36:48.878375+00
aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	t	t	0	2	2	f	2026-12-29 10:37:13.747585+00	2026-12-29 10:37:20.157369+00
aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	f5f5099d-daff-4e53-b666-469b21809fc3	t	t	1	2	1	f	2026-12-29 10:37:29.223114+00	2026-12-29 10:37:31.219617+00
aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	79d0e7c7-015e-429c-9160-7c6e3c4fc940	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	t	t	2	2	1	t	2026-12-29 10:37:55.583732+00	2026-12-29 10:37:55.583732+00
aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	79d0e7c7-015e-429c-9160-7c6e3c4fc940	77564c81-bfe6-4508-8fb6-3f9b68456a2c	t	t	2	2	0	t	2026-12-29 10:38:04.732533+00	2026-12-29 10:38:04.732533+00
f045a00d-97a0-4cbf-8285-782ee40b4579	16bcd386-7269-47a9-86c7-60ffade76484	e457873d-3210-44e3-87ed-86c6e0fbfb8c	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	t	t	1	2	2	f	2026-12-29 10:46:58.979673+00	2026-12-29 10:46:58.979673+00
f045a00d-97a0-4cbf-8285-782ee40b4579	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	t	t	1	2	1	f	2026-12-29 10:47:16.505612+00	2026-12-29 10:47:16.505612+00
f045a00d-97a0-4cbf-8285-782ee40b4579	cfeda7d2-c90a-4075-a547-514b3df61411	96e69d68-43d0-4cb7-91dc-bc9ef555cc85	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	t	t	2	2	1	t	2026-12-29 16:59:29.616826+00	2026-12-29 16:59:31.794378+00
4cb4f05e-d329-48b0-b5a3-b08e4293b3de	cfeda7d2-c90a-4075-a547-514b3df61411	96e69d68-43d0-4cb7-91dc-bc9ef555cc85	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	t	t	2	2	0	t	2026-12-30 05:06:42.491533+00	2026-12-30 05:06:45.20452+00
\.


--
-- Data for Name: cards; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.cards (id, section_id, slug, title, theory, questions_per_attempt, "position", created_at) FROM stdin;
c48024aa-93fd-4078-8631-130f7809b476	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	quad-1	Параллелограмм	Параллелограмм — это четырёхугольник, у которого противоположные стороны параллельны. Свойства: противоположные стороны равны, противоположные углы равны, диагонали делятся пополам.	2	0	2026-12-28 13:05:11.857684+00
6a17a92b-5b37-4dce-a069-d38459831526	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	quad-2	Прямоугольник	Прямоугольник — это параллелограмм, у которого все углы прямые. Свойства: все углы равны 90°, диагонали равны, противоположные стороны равны и параллельны.	2	1	2026-12-28 13:05:11.857684+00
b33a9fa0-85bb-4089-8a37-a3564a2cac80	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	quad-3	Ромб	Ромб — это параллелограмм, у которого все стороны равны. Свойства: все стороны равны, противоположные углы равны, диагонали перпендикулярны и делят углы пополам.	2	2	2026-12-28 13:05:11.857684+00
47bb943d-8128-4c15-8dd9-bc7807c991cb	f3709d7f-c8f0-4cd7-9781-ae7ef88ffdcd	pyth-1	Основы теоремы Пифагора	Теорема Пифагора: в прямоугольном треугольнике квадрат гипотенузы равен сумме квадратов катетов. Формула: c² = a² + b², где c — гипотенуза, a и b — катеты.	2	0	2026-12-28 13:05:11.857684+00
f7cc9707-d2f5-43af-a13b-30a667165d71	f3709d7f-c8f0-4cd7-9781-ae7ef88ffdcd	pyth-2	Применение теоремы	Теорема Пифагора используется для нахождения неизвестной стороны прямоугольного треугольника, проверки прямоугольности треугольника, решения задач на построение.	2	1	2026-12-28 13:05:11.857684+00
c4b736fd-102a-4222-a066-ff066fe44cfb	57340cd3-e542-4707-a0e2-c42f3d9c454f	coord-1	Декартова система координат	Декартова система координат состоит из двух перпендикулярных осей: оси X (абсцисс) и оси Y (ординат). Точка задается парой чисел (x, y).	2	0	2026-12-28 13:05:11.857684+00
b456760f-4820-4d6d-b75a-b5d6070380da	fb7424c6-40b1-430f-b620-9a130a502a87	vol-1	Куб	Куб — это правильный многогранник, все грани которого являются квадратами. Объем куба: V = a³, где a — длина ребра.	2	0	2026-12-28 13:05:11.857684+00
d79148d1-016e-429a-800a-51f8e51fb234	41d98296-6c47-4678-ad94-8460c492dfd4	vec-1	Основы векторов	Вектор — это направленный отрезок, имеющий длину и направление. Вектор задается координатами начала и конца или координатами самого вектора.	2	0	2026-12-28 13:05:11.857684+00
d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	e457873d-3210-44e3-87ed-86c6e0fbfb8c	info-1	Информация	Информация — это сведения об объектах и явлениях окружающей среды, их параметрах, свойствах и состоянии, которые уменьшают имеющуюся о них степень неопределенности, неполноты знаний. Информация имеет свойства: объективность, достоверность, полнота, актуальность, полезность.	2	0	2026-12-28 13:05:11.857684+00
38c59da4-d25a-4ca0-8e88-815edc8aaa8f	e457873d-3210-44e3-87ed-86c6e0fbfb8c	info-2	Количество информации	Количество информации — это мера уменьшения неопределенности знания. Измеряется в битах. Формула Хартли: I = log₂N, где N — количество равновероятных событий. Формула Шеннона учитывает вероятности событий.	2	1	2026-12-28 13:05:11.857684+00
941271c6-6b36-4110-a65c-c5dcf8a049ff	e457873d-3210-44e3-87ed-86c6e0fbfb8c	info-3	Бит и байт	Бит (binary digit) — минимальная единица измерения информации, принимающая значение 0 или 1. Байт — единица измерения информации, равная 8 битам. 1 байт может представлять 256 различных значений (2⁸).	2	2	2026-12-28 13:05:11.857684+00
39bc8d9f-7816-4ba9-afcc-6b0f63d99921	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	entropy-1	Энтропия Шеннона	Энтропия Шеннона — мера неопределенности случайной величины. Формула: H(X) = -Σ p(x)log₂p(x), где p(x) — вероятность события x. Энтропия максимальна при равновероятных событиях и равна нулю при полной определенности.	2	0	2026-12-28 13:05:11.857684+00
f5f5099d-daff-4e53-b666-469b21809fc3	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	entropy-2	Избыточность информации	Избыточность информации — это часть информации, которая не несет новой информации и может быть удалена без потери смысла. Избыточность R = 1 - H/H_max, где H — реальная энтропия, H_max — максимальная энтропия. Избыточность помогает в обнаружении и исправлении ошибок.	2	1	2026-12-28 13:05:11.857684+00
b8bbc7e0-8e73-46b0-95fe-1f9260c8ae92	3bc28fee-ec02-4a8e-8b47-e419bfc1c6db	code-1	Двоичное кодирование	Двоичное кодирование — представление информации с помощью двух символов (0 и 1). Это основа работы компьютеров. Любая информация (текст, изображения, звук) в компьютере представлена в двоичном виде. ASCII — стандарт кодирования символов, использует 7-8 бит на символ.	2	0	2026-12-28 13:05:11.857684+00
5ebc7717-129f-4f72-80cc-74736ac69c0a	3bc28fee-ec02-4a8e-8b47-e419bfc1c6db	code-2	Коды с исправлением ошибок	Коды с исправлением ошибок (ECC) — методы кодирования, позволяющие обнаруживать и исправлять ошибки при передаче данных. Примеры: код Хэмминга, циклические коды. Принцип: добавление избыточных бит (контрольных сумм) для проверки целостности данных.	2	1	2026-12-28 13:05:11.857684+00
c4067e29-dfe7-41e4-a664-f20bb6a1ce32	79d0e7c7-015e-429c-9160-7c6e3c4fc940	comp-1	Алгоритмы сжатия	Сжатие данных — процесс уменьшения объема данных без потери информации (без потерь) или с допустимыми потерями (с потерями). Без потерь: RLE, LZ77, LZW, Huffman. С потерями: JPEG, MP3, MPEG. Коэффициент сжатия = исходный размер / сжатый размер.	2	0	2026-12-28 13:05:11.857684+00
77564c81-bfe6-4508-8fb6-3f9b68456a2c	79d0e7c7-015e-429c-9160-7c6e3c4fc940	comp-2	Кодирование Хаффмана	Кодирование Хаффмана — алгоритм оптимального префиксного кодирования без потерь. Часто встречающиеся символы кодируются короткими кодами, редкие — длинными. Это уменьшает среднюю длину кода. Алгоритм строит дерево Хаффмана на основе частот символов.	2	1	2026-12-28 13:05:11.857684+00
7c8ac3ed-4938-49f4-a695-fcd51eb7b027	3e44e10c-5453-4941-8223-3da2498c1a22	chan-1	Пропускная способность канала	Пропускная способность канала (C) — максимальная скорость передачи информации по каналу связи без ошибок. Формула Шеннона: C = B × log₂(1 + S/N), где B — ширина полосы частот, S/N — отношение сигнал/шум. Измеряется в битах в секунду (бит/с).	2	0	2026-12-28 13:05:11.857684+00
0b16cc2c-e33e-4b52-af56-64686b046bbb	3e44e10c-5453-4941-8223-3da2498c1a22	chan-2	Теорема Найквиста	Теорема Найквиста (теорема отсчетов) утверждает, что для точного восстановления аналогового сигнала частота дискретизации должна быть не менее чем в 2 раза больше максимальной частоты сигнала. Частота Найквиста = 2 × f_max. Это основа цифровой обработки сигналов.	2	1	2026-12-28 13:05:11.857684+00
77db5e4a-cbc4-4ced-b8d3-a35035a0c487	796519c4-3cd0-45ce-9e88-f5550934eb73	новая-карточка	Новая карточка	Теоретический материал карточки.	2	0	2026-12-28 14:16:04.098668+00
2abf2087-9f91-4ada-a40a-0b45bdcf2e36	96e69d68-43d0-4cb7-91dc-bc9ef555cc85	равномерное-движение-и-законы-ньютона	Равномерное движение и законы Ньютона	Механика изучает механическое движение тел и взаимодействия между ними.\n1. Равномерное прямолинейное движение — движение с постоянной скоростью: v = S / t (в СИ измеряется в м/с).\n2. Инертность — свойство тела сохранять скорость неизменной при отсутствии внешних воздействий. Мерой инертности является масса (m, измеряется в кг).\n3. Второй закон Ньютона: ускорение тела прямо пропорционально равнодействующей силе и обратно пропорционально его массе: F = m * a (сила измеряется в ньютонах, Н).	2	0	2026-12-29 16:58:39.722663+00
\.


--
-- Data for Name: courses; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.courses (id, slug, name, description, category, image_url, published, max_attempts, created_by, created_at, updated_at) FROM stdin;
5bc372a2-a290-4ad3-b451-992965a1040d	geometry	Геометрия	изучение основ геометрии	геометрия	../images/course-background.svg	t	3	0a708b7f-621c-4c94-9d78-0e74a61c1094	2026-12-28 13:05:11.857684+00	2026-12-28 13:05:11.857684+00
16bcd386-7269-47a9-86c7-60ffade76484	information_theory	Теория информации	изучение основ теории информации, терминов и понятий	информатика	../images/course-background.svg	t	3	0a708b7f-621c-4c94-9d78-0e74a61c1094	2026-12-28 13:05:11.857684+00	2026-12-28 13:05:11.857684+00
52573dc0-81ed-42c9-ade7-6af9321ba81a	new-course	Новый курс	Курс, созданный учителем в Card EP.	информатика	../images/course-background.svg	t	3	83362d01-2b91-4098-a939-7624615d2b8a	2026-12-28 14:16:04.098668+00	2026-12-28 14:16:04.098668+00
cfeda7d2-c90a-4075-a547-514b3df61411	physics-mechanics	Физика: Основы механики	Базовый курс по кинематике и динамике: равномерное и равноускоренное движение, законы Ньютона, импульс и энергия.	Физика	../images/course-background.svg	t	3	0a708b7f-621c-4c94-9d78-0e74a61c1094	2026-12-29 16:58:39.722663+00	2026-12-29 16:58:39.722663+00
\.


--
-- Data for Name: enrollments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.enrollments (user_id, course_id, created_at) FROM stdin;
83362d01-2b91-4098-a939-7624615d2b8a	52573dc0-81ed-42c9-ade7-6af9321ba81a	2026-12-28 14:16:13.685118+00
f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	2026-12-28 14:17:34.354935+00
952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	2026-12-29 10:34:16.385389+00
aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	2026-12-29 10:36:40.990908+00
f045a00d-97a0-4cbf-8285-782ee40b4579	16bcd386-7269-47a9-86c7-60ffade76484	2026-12-29 10:46:47.778483+00
f045a00d-97a0-4cbf-8285-782ee40b4579	cfeda7d2-c90a-4075-a547-514b3df61411	2026-12-29 16:59:02.417581+00
4cb4f05e-d329-48b0-b5a3-b08e4293b3de	cfeda7d2-c90a-4075-a547-514b3df61411	2026-12-30 05:06:29.569196+00
\.


--
-- Data for Name: question_options; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.question_options (id, question_id, text, is_correct, "position", created_at) FROM stdin;
d453ef3e-5101-4b24-9194-fd4eaba0713a	1dea70af-c4b5-4438-92b9-cc7100596100	Противоположные стороны параллельны	f	0	2026-12-28 13:05:11.857684+00
fc08e1ac-697a-4cfc-87f1-40712e3a285d	1dea70af-c4b5-4438-92b9-cc7100596100	Противоположные стороны равны	f	1	2026-12-28 13:05:11.857684+00
56bc9a22-3844-454f-a18e-a23b7e3205e9	1dea70af-c4b5-4438-92b9-cc7100596100	Все углы прямые	t	2	2026-12-28 13:05:11.857684+00
ed558dd8-8d88-436a-b405-d4559f5d40a5	1dea70af-c4b5-4438-92b9-cc7100596100	Диагонали делятся пополам	f	3	2026-12-28 13:05:11.857684+00
ee4ad5b2-529a-43b6-a89c-c53ff60f2be5	4734a4c6-f5a8-48f1-b106-dae8a72bc07a	Трапеция	f	0	2026-12-28 13:05:11.857684+00
7ccd9e3b-b0b9-43e5-8aec-3878fce6a83f	4734a4c6-f5a8-48f1-b106-dae8a72bc07a	Параллелограмм	t	1	2026-12-28 13:05:11.857684+00
a7d9882e-fc93-461b-86fd-6adc7d714825	4734a4c6-f5a8-48f1-b106-dae8a72bc07a	Ромб	f	2	2026-12-28 13:05:11.857684+00
d6d3572a-029c-4321-a588-0d65cb70541f	4734a4c6-f5a8-48f1-b106-dae8a72bc07a	Прямоугольник	f	3	2026-12-28 13:05:11.857684+00
3637c9ee-3c2b-40d4-8792-bb04e6996a5b	a5e93e05-9cd9-40eb-be39-8f1b5933f8bd	Они делятся пополам	t	0	2026-12-28 13:05:11.857684+00
67ec90a5-8164-4387-879b-05e4f3fccdcd	a5e93e05-9cd9-40eb-be39-8f1b5933f8bd	Они всегда равны	f	1	2026-12-28 13:05:11.857684+00
9b986032-b858-4460-85b9-25098c4950f3	a5e93e05-9cd9-40eb-be39-8f1b5933f8bd	Они всегда перпендикулярны	f	2	2026-12-28 13:05:11.857684+00
49d051ec-5981-43c3-85b2-842309ec9609	a5e93e05-9cd9-40eb-be39-8f1b5933f8bd	Они не пересекаются	f	3	2026-12-28 13:05:11.857684+00
20024dcf-c666-4217-b026-df3f01a881b9	d2f71e13-a17f-4587-b59f-7ee869f07329	180°	f	0	2026-12-28 13:05:11.857684+00
f6e5b4e6-d41e-4b0b-b6c7-03b4991ff2d1	d2f71e13-a17f-4587-b59f-7ee869f07329	270°	f	1	2026-12-28 13:05:11.857684+00
4fa0389f-b55e-4ecd-a506-8618c15c74ce	d2f71e13-a17f-4587-b59f-7ee869f07329	360°	t	2	2026-12-28 13:05:11.857684+00
6e6c4f5f-6033-4fe9-9ad1-c15672dc7ec8	d2f71e13-a17f-4587-b59f-7ee869f07329	450°	f	3	2026-12-28 13:05:11.857684+00
15f7556e-e0f5-4c19-94c9-1157e1d4da91	c63b0494-67ce-4e2d-bfde-86938cc6500f	Не равны	f	0	2026-12-28 13:05:11.857684+00
cf17b12c-c5a6-44d5-9b64-a75539a0365a	c63b0494-67ce-4e2d-bfde-86938cc6500f	Равны	t	1	2026-12-28 13:05:11.857684+00
35463871-f908-43d4-a349-a5f64f42df0e	c63b0494-67ce-4e2d-bfde-86938cc6500f	Перпендикулярны	f	2	2026-12-28 13:05:11.857684+00
f4b3e479-c0e7-449e-9859-4d9a63596711	c63b0494-67ce-4e2d-bfde-86938cc6500f	Параллельны	f	3	2026-12-28 13:05:11.857684+00
918b84be-19f1-4eee-8573-16b2c062bd13	2ef76ac6-8a74-48ed-be25-7532f681e8dd	45°	f	0	2026-12-28 13:05:11.857684+00
4da102bb-7f26-47ce-b2f1-201d63fc9d26	2ef76ac6-8a74-48ed-be25-7532f681e8dd	60°	f	1	2026-12-28 13:05:11.857684+00
7ef7dd25-3cae-4b3c-b422-b11a8b2e1716	2ef76ac6-8a74-48ed-be25-7532f681e8dd	90°	t	2	2026-12-28 13:05:11.857684+00
08200a72-e8f2-4872-8693-b5184b818894	2ef76ac6-8a74-48ed-be25-7532f681e8dd	120°	f	3	2026-12-28 13:05:11.857684+00
e323f313-2a5e-4297-b935-6e2f44ff6d9a	f5f7cd49-80da-454b-a72f-f1600394cd7d	Все углы прямые	f	0	2026-12-28 13:05:11.857684+00
50d06b2d-227c-47e8-a6ca-6ecc0c9c6657	f5f7cd49-80da-454b-a72f-f1600394cd7d	Все стороны равны	t	1	2026-12-28 13:05:11.857684+00
5f4f53c0-8586-4821-af09-51f7a7e85d91	f5f7cd49-80da-454b-a72f-f1600394cd7d	Диагонали равны	f	2	2026-12-28 13:05:11.857684+00
426bad35-153a-4e84-b62a-27b75ee1b32e	f5f7cd49-80da-454b-a72f-f1600394cd7d	Нет отличий	f	3	2026-12-28 13:05:11.857684+00
9b30850f-3687-457d-ac0c-f8467d33a62d	fca9866b-c7c4-4998-8761-b38e4c1c949a	Параллельно	f	0	2026-12-28 13:05:11.857684+00
292c2359-b131-4650-86a4-9ba4f312275d	fca9866b-c7c4-4998-8761-b38e4c1c949a	Перпендикулярно	t	1	2026-12-28 13:05:11.857684+00
182c5eee-eb4f-4548-b969-0305c7249bf2	fca9866b-c7c4-4998-8761-b38e4c1c949a	Они не пересекаются	f	2	2026-12-28 13:05:11.857684+00
98c0d509-2ee7-4ad1-aa5f-8ad0ebdc991f	fca9866b-c7c4-4998-8761-b38e4c1c949a	Под углом 30°	f	3	2026-12-28 13:05:11.857684+00
0b96285a-89af-4506-80d3-ee882f3f84f4	cb0c27e9-d6b4-431d-8ffa-29906c860d4c	Только к трапециям	f	0	2026-12-28 13:05:11.857684+00
203c418a-b098-4d4e-9cb3-9ebaba45015a	cb0c27e9-d6b4-431d-8ffa-29906c860d4c	К параллелограммам	t	1	2026-12-28 13:05:11.857684+00
71ad19c3-e4e1-4b4d-9726-c20bf437c841	cb0c27e9-d6b4-431d-8ffa-29906c860d4c	Только к прямоугольникам	f	2	2026-12-28 13:05:11.857684+00
1ce7edb8-96f0-4138-80fa-a4b7f38bbe80	cb0c27e9-d6b4-431d-8ffa-29906c860d4c	К произвольным четырёхугольникам	f	3	2026-12-28 13:05:11.857684+00
c7d6778d-6e75-4a25-abfa-20e867620731	80d6fab6-8dee-42b0-906e-40697bddb8a9	5	t	0	2026-12-28 13:05:11.857684+00
1faacc86-b028-427c-853c-76ae33d7f76d	80d6fab6-8dee-42b0-906e-40697bddb8a9	7	f	1	2026-12-28 13:05:11.857684+00
30186227-e695-4784-8a00-d5f8eea42c7d	80d6fab6-8dee-42b0-906e-40697bddb8a9	12	f	2	2026-12-28 13:05:11.857684+00
79836b63-5900-40e9-a5fb-dc636c2dd4af	80d6fab6-8dee-42b0-906e-40697bddb8a9	25	f	3	2026-12-28 13:05:11.857684+00
50506a8d-858b-4cf7-97f9-c230a26fe572	fee819c2-b8e1-4b07-bc83-a0a40826c4f6	Любому треугольнику	f	0	2026-12-28 13:05:11.857684+00
e0baf485-987b-4796-9988-581501a86de3	fee819c2-b8e1-4b07-bc83-a0a40826c4f6	Прямоугольному треугольнику	t	1	2026-12-28 13:05:11.857684+00
2df743f5-5887-4e66-b085-8d6f3d1f8da7	fee819c2-b8e1-4b07-bc83-a0a40826c4f6	Равностороннему треугольнику	f	2	2026-12-28 13:05:11.857684+00
d7c2f7ae-81f3-487d-87ad-79a8a87a1c5a	fee819c2-b8e1-4b07-bc83-a0a40826c4f6	Равнобедренному треугольнику	f	3	2026-12-28 13:05:11.857684+00
99cdd7f2-aa2a-42d3-b5e9-3909e3524cf0	51ab1ee4-1343-4c49-bafa-d6224546a824	c = a + b	f	0	2026-12-28 13:05:11.857684+00
af3e5325-6403-41e8-a66a-cc43f7a53c4e	51ab1ee4-1343-4c49-bafa-d6224546a824	c² = a² + b²	t	1	2026-12-28 13:05:11.857684+00
fe539ef9-11c0-447a-a645-581b8ba6dbe3	51ab1ee4-1343-4c49-bafa-d6224546a824	c² = a² - b²	f	2	2026-12-28 13:05:11.857684+00
e79b0c21-0b66-42ac-9f38-c022eecf0461	51ab1ee4-1343-4c49-bafa-d6224546a824	c = a × b	f	3	2026-12-28 13:05:11.857684+00
91df40dc-e33a-45bb-9ac2-d0a47ac2d0d8	fb9d5e7e-661f-48a8-9e61-890529aa5017	Остроугольный	f	0	2026-12-28 13:05:11.857684+00
c9ebd3ee-859a-4ecd-b892-001039c91ce6	fb9d5e7e-661f-48a8-9e61-890529aa5017	Тупоугольный	f	1	2026-12-28 13:05:11.857684+00
9f825713-ee94-4d1f-9eaf-8a41004fe8ef	fb9d5e7e-661f-48a8-9e61-890529aa5017	Прямоугольный	t	2	2026-12-28 13:05:11.857684+00
b9d70ab5-93dc-4ff2-9022-666a18bde952	fb9d5e7e-661f-48a8-9e61-890529aa5017	Равносторонний	f	3	2026-12-28 13:05:11.857684+00
465717c7-5cbe-4d88-8fdd-f9253221a7d5	329d457e-49b1-4c14-b171-8e0049210cf3	8	f	0	2026-12-28 13:05:11.857684+00
da2b362d-5533-4022-87d5-483499d4d974	329d457e-49b1-4c14-b171-8e0049210cf3	10	f	1	2026-12-28 13:05:11.857684+00
27c68466-820d-477b-8496-ba13dc680e75	329d457e-49b1-4c14-b171-8e0049210cf3	12	t	2	2026-12-28 13:05:11.857684+00
bfaeadcf-9eef-430f-9870-ef9a58fd8163	329d457e-49b1-4c14-b171-8e0049210cf3	18	f	3	2026-12-28 13:05:11.857684+00
b7003b09-a117-43bc-976c-d1eca578f353	91313fdf-5488-48a4-9d1a-e5ec11046279	Проверить равенство a + b = c	f	0	2026-12-28 13:05:11.857684+00
54ad4d14-38a4-4196-9903-420dd5c56516	91313fdf-5488-48a4-9d1a-e5ec11046279	Проверить равенство a² + b² = c² для наибольшей стороны c	t	1	2026-12-28 13:05:11.857684+00
02084e49-8480-4841-aaca-41f256dc6137	91313fdf-5488-48a4-9d1a-e5ec11046279	Проверить равенство a × b = c	f	2	2026-12-28 13:05:11.857684+00
11b3df45-3913-467e-b665-b1e2bd426a3e	91313fdf-5488-48a4-9d1a-e5ec11046279	Проверить, что все стороны равны	f	3	2026-12-28 13:05:11.857684+00
804dcf07-38ae-4d7b-8d19-20ca643437cd	186b5a1b-d021-4069-84e0-67a4935e3b4d	I	f	0	2026-12-28 13:05:11.857684+00
b69d74cc-a1ba-412c-bed1-df1c4d37f5eb	186b5a1b-d021-4069-84e0-67a4935e3b4d	II	f	1	2026-12-28 13:05:11.857684+00
91d94e08-766f-4cc8-86e1-32d774b4d114	186b5a1b-d021-4069-84e0-67a4935e3b4d	III	f	2	2026-12-28 13:05:11.857684+00
f0a2debe-4b1e-42b1-81dd-ddf75f9f5dbb	186b5a1b-d021-4069-84e0-67a4935e3b4d	IV	t	3	2026-12-28 13:05:11.857684+00
3149d7a2-2c30-4800-bc94-08f474565aeb	836d1abe-7b3a-4c15-8169-457d781759fb	Ось ординат Y	f	0	2026-12-28 13:05:11.857684+00
6ace109f-095f-4226-9b3a-a3af9a19d2f0	836d1abe-7b3a-4c15-8169-457d781759fb	Ось абсцисс X	t	1	2026-12-28 13:05:11.857684+00
c74fa8ee-6275-4d44-8983-b866c0edb0bb	836d1abe-7b3a-4c15-8169-457d781759fb	Ось аппликат Z	f	2	2026-12-28 13:05:11.857684+00
eeb18dab-c15b-43a4-9cee-c347e3cc99e1	836d1abe-7b3a-4c15-8169-457d781759fb	Биссектриса	f	3	2026-12-28 13:05:11.857684+00
963cba17-0489-4a82-9f6a-7a4b6dd3f0bb	7bd96153-184a-48b8-ae22-7fa065eb0b53	I	f	0	2026-12-28 13:05:11.857684+00
a9efb8f4-2c42-4ad4-9f6b-3c12bf55c192	7bd96153-184a-48b8-ae22-7fa065eb0b53	II	t	1	2026-12-28 13:05:11.857684+00
448cb19b-5fc3-451a-91ca-7c71604b3fab	7bd96153-184a-48b8-ae22-7fa065eb0b53	III	f	2	2026-12-28 13:05:11.857684+00
6184de5e-de87-4603-aa42-e242a03d87cd	7bd96153-184a-48b8-ae22-7fa065eb0b53	IV	f	3	2026-12-28 13:05:11.857684+00
6fa843aa-68b2-4783-bff9-947d98634651	f3b1b69c-fecc-4e43-a6a8-79461da425e4	25	f	0	2026-12-28 13:05:11.857684+00
347ce53a-4830-4110-b6b3-e1e56f14df83	f3b1b69c-fecc-4e43-a6a8-79461da425e4	125	t	1	2026-12-28 13:05:11.857684+00
f0c0cedf-cb79-44b3-934c-9582459a4fec	f3b1b69c-fecc-4e43-a6a8-79461da425e4	150	f	2	2026-12-28 13:05:11.857684+00
0149d58b-2c6a-459f-8b14-4dfd6f7c8f8c	f3b1b69c-fecc-4e43-a6a8-79461da425e4	200	f	3	2026-12-28 13:05:11.857684+00
f5a177da-7151-4248-8272-f9cc3a9ac4f3	30e2e497-3b89-4a38-b533-c791e1f0f5d6	4	f	0	2026-12-28 13:05:11.857684+00
ff1cca28-59cd-4313-996a-bb22154af9c4	30e2e497-3b89-4a38-b533-c791e1f0f5d6	6	t	1	2026-12-28 13:05:11.857684+00
855ff497-1c46-4978-b421-dcf5ed8961b7	30e2e497-3b89-4a38-b533-c791e1f0f5d6	8	f	2	2026-12-28 13:05:11.857684+00
3cd5c549-8fd8-4fc5-9e59-b7ed29d13185	30e2e497-3b89-4a38-b533-c791e1f0f5d6	12	f	3	2026-12-28 13:05:11.857684+00
5a941f99-b808-4d3e-8673-a922f94598fa	8bcfc4e3-f079-4509-8394-e5619b95aaa6	9	f	0	2026-12-28 13:05:11.857684+00
802695c4-07dd-4bae-b385-f9ceea8a7c22	8bcfc4e3-f079-4509-8394-e5619b95aaa6	18	f	1	2026-12-28 13:05:11.857684+00
8d42505f-d7a0-4489-b4e0-f74a3d1f8c7b	8bcfc4e3-f079-4509-8394-e5619b95aaa6	27	t	2	2026-12-28 13:05:11.857684+00
6b2855bd-9972-4c3c-914d-a3ffa870982b	8bcfc4e3-f079-4509-8394-e5619b95aaa6	36	f	3	2026-12-28 13:05:11.857684+00
6aba400d-2567-4aa1-bf26-60056a68a981	cafe28e2-32ab-4e14-a7e2-aca5749398fd	Только длиной	f	0	2026-12-28 13:05:11.857684+00
6bfeb096-b489-45c3-a4d2-1668c2435c59	cafe28e2-32ab-4e14-a7e2-aca5749398fd	Только направлением	f	1	2026-12-28 13:05:11.857684+00
76d14c63-c9e2-483c-a5df-ece0fad33bf1	cafe28e2-32ab-4e14-a7e2-aca5749398fd	Длиной и направлением	t	2	2026-12-28 13:05:11.857684+00
ec4b974f-a964-4135-b636-b6d3271a5cbf	cafe28e2-32ab-4e14-a7e2-aca5749398fd	Точкой	f	3	2026-12-28 13:05:11.857684+00
b37a8164-93c9-4421-8be2-11eaaf884b75	aec1c63c-410c-48b9-b2a1-5137d3c77f60	(3, 4)	t	0	2026-12-28 13:05:11.857684+00
b1a93b25-2a1d-44e8-8fa6-4fdf0cb26759	aec1c63c-410c-48b9-b2a1-5137d3c77f60	(5, 8)	f	1	2026-12-28 13:05:11.857684+00
a4265c17-cd8b-4d3d-b465-24bb0860044b	aec1c63c-410c-48b9-b2a1-5137d3c77f60	(-3, -4)	f	2	2026-12-28 13:05:11.857684+00
9c2e77d2-3962-4753-983a-2b7c19233339	aec1c63c-410c-48b9-b2a1-5137d3c77f60	(4, 6)	f	3	2026-12-28 13:05:11.857684+00
22baf8a4-f6bd-412c-892f-6d20ac0889e6	e30d4584-c35f-4372-8a04-2a7761a0ec69	3	f	0	2026-12-28 13:05:11.857684+00
1e7e728e-a140-4000-a921-38de69cd7cc2	e30d4584-c35f-4372-8a04-2a7761a0ec69	4	f	1	2026-12-28 13:05:11.857684+00
c97b461e-6b0d-4463-a9ea-fea54d5550a6	e30d4584-c35f-4372-8a04-2a7761a0ec69	5	t	2	2026-12-28 13:05:11.857684+00
e418154b-2b71-4204-ab12-726e5cdb630d	e30d4584-c35f-4372-8a04-2a7761a0ec69	7	f	3	2026-12-28 13:05:11.857684+00
a6723a80-b5be-4021-b738-c3e1113ef717	18a684e8-4ec9-45c5-bfa7-88027a358003	Данные в памяти компьютера	f	0	2026-12-28 13:05:11.857684+00
da9a0054-2c8b-4606-be60-046573a86a46	18a684e8-4ec9-45c5-bfa7-88027a358003	Сведения, уменьшающие неопределенность	t	1	2026-12-28 13:05:11.857684+00
85fabdd2-5536-4e5e-97c3-b46fa1b515ee	18a684e8-4ec9-45c5-bfa7-88027a358003	Текст на экране	f	2	2026-12-28 13:05:11.857684+00
86ae8a32-8921-4d85-8b21-d7b757d73c2f	18a684e8-4ec9-45c5-bfa7-88027a358003	Цифры и числа	f	3	2026-12-28 13:05:11.857684+00
1cfdb2c3-ea4a-4e49-a16f-d95681e3f6be	6efebbb1-a55f-46ec-8f7c-ec0959aa2447	Объективность	f	0	2026-12-28 13:05:11.857684+00
dea5b393-3bde-4f7f-8765-d2e35ff7eeeb	6efebbb1-a55f-46ec-8f7c-ec0959aa2447	Достоверность	f	1	2026-12-28 13:05:11.857684+00
fc633cde-0926-4ccd-bf79-862f19bfb89b	6efebbb1-a55f-46ec-8f7c-ec0959aa2447	Физическая масса	t	2	2026-12-28 13:05:11.857684+00
1606d798-1e39-44d1-b9b4-02764310d433	6efebbb1-a55f-46ec-8f7c-ec0959aa2447	Актуальность	f	3	2026-12-28 13:05:11.857684+00
9c9ebcf5-d6a8-4de0-9bf3-4daf550e006d	bf8e3278-c0ef-4b90-a767-072d1eb91c24	Соответствие текущему моменту и задаче	t	0	2026-12-28 13:05:11.857684+00
0c22e608-6e62-4ed2-b269-a0207aa0b1d2	bf8e3278-c0ef-4b90-a767-072d1eb91c24	Большой объём файла	f	1	2026-12-28 13:05:11.857684+00
8701c69d-b737-4ff3-a237-86c78f1d7ac2	bf8e3278-c0ef-4b90-a767-072d1eb91c24	Наличие только числовых данных	f	2	2026-12-28 13:05:11.857684+00
e576ca22-0b7c-40fa-be8c-c3699867c68c	bf8e3278-c0ef-4b90-a767-072d1eb91c24	Обязательное хранение в компьютере	f	3	2026-12-28 13:05:11.857684+00
b9330db0-53c5-48d6-a1d8-046f8332fc33	e4c33652-e4ea-4d01-941a-c4db43538268	В байтах	f	0	2026-12-28 13:05:11.857684+00
e38f81bb-8dc7-4c70-bd12-5e0bc3d81e36	e4c33652-e4ea-4d01-941a-c4db43538268	В битах	t	1	2026-12-28 13:05:11.857684+00
b63d6d3b-c78a-4ca4-87f6-87f8e0098fb5	e4c33652-e4ea-4d01-941a-c4db43538268	В килобайтах	f	2	2026-12-28 13:05:11.857684+00
a3040ed8-392c-4693-81f0-a71903d5ce7a	e4c33652-e4ea-4d01-941a-c4db43538268	В мегабайтах	f	3	2026-12-28 13:05:11.857684+00
adce4324-5d6b-40da-b8e9-3ac148a78adc	118bb5e7-76a6-49c6-ae77-a3b5a33ddec5	Количество бит	f	0	2026-12-28 13:05:11.857684+00
57f58134-bd12-4a51-a9a0-26a6fcb3ca6e	118bb5e7-76a6-49c6-ae77-a3b5a33ddec5	Количество равновероятных событий	t	1	2026-12-28 13:05:11.857684+00
1f324ef0-afe4-454e-a55f-c36176fa515c	118bb5e7-76a6-49c6-ae77-a3b5a33ddec5	Вероятность события	f	2	2026-12-28 13:05:11.857684+00
8488bbf7-c945-4077-ace2-bad421ec7445	118bb5e7-76a6-49c6-ae77-a3b5a33ddec5	Скорость передачи	f	3	2026-12-28 13:05:11.857684+00
53437f76-1dfc-4bb2-8ce5-6ff8a68f744a	73160ed3-b7f2-4439-b0fd-c35b59533282	2 бита	f	0	2026-12-28 13:05:11.857684+00
6ba4005f-7512-42e7-97a4-9c8b5d2c3f9e	73160ed3-b7f2-4439-b0fd-c35b59533282	3 бита	t	1	2026-12-28 13:05:11.857684+00
71fcf3eb-a884-417c-a028-a264bc392ef0	73160ed3-b7f2-4439-b0fd-c35b59533282	4 бита	f	2	2026-12-28 13:05:11.857684+00
504eb622-26c1-4821-ab32-1ed7681faf51	73160ed3-b7f2-4439-b0fd-c35b59533282	8 бит	f	3	2026-12-28 13:05:11.857684+00
9a9f1a8c-19fb-4b16-a1a7-8e388c2375c4	30b44f59-c45e-4838-9013-1e31a87c5392	4	f	0	2026-12-28 13:05:11.857684+00
c4458168-dbeb-4d12-a41a-41c60dbbadac	30b44f59-c45e-4838-9013-1e31a87c5392	8	t	1	2026-12-28 13:05:11.857684+00
077f99ce-e0f3-4dc0-a0fe-a76fa6c9df0a	30b44f59-c45e-4838-9013-1e31a87c5392	16	f	2	2026-12-28 13:05:11.857684+00
b4b00690-2b41-4980-8360-e4bb38e06014	30b44f59-c45e-4838-9013-1e31a87c5392	32	f	3	2026-12-28 13:05:11.857684+00
7d21c70c-97e9-4687-8e85-267716887644	e90093b3-d68c-4315-be87-1a1f9403ff5b	128	f	0	2026-12-28 13:05:11.857684+00
d004c637-ece2-4bdb-87ba-8fb9bae9ad98	e90093b3-d68c-4315-be87-1a1f9403ff5b	256	t	1	2026-12-28 13:05:11.857684+00
10dc3a06-5040-47a6-ba0c-e5db692266c1	e90093b3-d68c-4315-be87-1a1f9403ff5b	512	f	2	2026-12-28 13:05:11.857684+00
ff98f312-1af2-4deb-b548-3e017f7b5a19	e90093b3-d68c-4315-be87-1a1f9403ff5b	1024	f	3	2026-12-28 13:05:11.857684+00
739566b3-619a-4526-9fd7-3726ba4b50d5	eaf8bd0a-0069-4cbc-b725-0472d8c6d6bb	8	f	0	2026-12-28 13:05:11.857684+00
fca611a2-3520-4a60-934b-ccded4d65f54	eaf8bd0a-0069-4cbc-b725-0472d8c6d6bb	10	f	1	2026-12-28 13:05:11.857684+00
a62a4805-d185-4838-be0d-b4765d7e6c68	eaf8bd0a-0069-4cbc-b725-0472d8c6d6bb	16	t	2	2026-12-28 13:05:11.857684+00
c410e6f8-d143-4704-a871-b324a7a39988	eaf8bd0a-0069-4cbc-b725-0472d8c6d6bb	32	f	3	2026-12-28 13:05:11.857684+00
cc3305ed-3a1a-4d37-a40e-ef7c042b79af	4b147b67-0526-40f3-9ae2-ac7a4e3b7c1f	Скорость передачи данных	f	0	2026-12-28 13:05:11.857684+00
7a5f12bf-18a8-408b-93dc-ee7fe03287b7	4b147b67-0526-40f3-9ae2-ac7a4e3b7c1f	Неопределенность случайной величины	t	1	2026-12-28 13:05:11.857684+00
6a325dae-4cf1-46c7-a0d2-211aabf51bd9	4b147b67-0526-40f3-9ae2-ac7a4e3b7c1f	Объем данных	f	2	2026-12-28 13:05:11.857684+00
7daa7186-1904-48bc-a0ea-90e9b4fb846b	4b147b67-0526-40f3-9ae2-ac7a4e3b7c1f	Качество сигнала	f	3	2026-12-28 13:05:11.857684+00
cc53d20f-88a0-4162-8b6b-e0c0efd43d87	d2f777a6-789e-4953-a27a-14cb1b87ce76	При полной определенности	f	0	2026-12-28 13:05:11.857684+00
e034350d-0b87-4367-91df-063801fca6e6	d2f777a6-789e-4953-a27a-14cb1b87ce76	При равновероятных событиях	t	1	2026-12-28 13:05:11.857684+00
7ac9ccb8-11b3-4468-ba42-601bf9e9c634	d2f777a6-789e-4953-a27a-14cb1b87ce76	При одном возможном исходе	f	2	2026-12-28 13:05:11.857684+00
f9360014-9981-42e5-8da3-04877b4d308a	d2f777a6-789e-4953-a27a-14cb1b87ce76	При нулевой вероятности	f	3	2026-12-28 13:05:11.857684+00
8bd6c461-96d6-487d-81c3-40a44b6fbd3a	9fa9e57e-333f-411a-9c1e-5547a8b7e87f	0	t	0	2026-12-28 13:05:11.857684+00
a3833ffc-370a-49d2-aa2a-cadf960ed387	9fa9e57e-333f-411a-9c1e-5547a8b7e87f	1	f	1	2026-12-28 13:05:11.857684+00
affc2e2b-4b7f-4794-8c00-1d2323491a1b	9fa9e57e-333f-411a-9c1e-5547a8b7e87f	8	f	2	2026-12-28 13:05:11.857684+00
d6777619-6cb7-4f9f-8700-6d97e7f97582	9fa9e57e-333f-411a-9c1e-5547a8b7e87f	Она бесконечна	f	3	2026-12-28 13:05:11.857684+00
15fc00b8-33ef-4489-95ac-ba37e8a7d22f	0b0b8830-5a70-41e1-a8cb-302673b55833	Увеличить скорость передачи	f	0	2026-12-28 13:05:11.857684+00
afbe0cc2-d167-45a1-85d9-4f11673676b3	0b0b8830-5a70-41e1-a8cb-302673b55833	Обнаружить и исправить ошибки	t	1	2026-12-28 13:05:11.857684+00
bd94779d-e24d-47b8-bba3-88743300f6c2	0b0b8830-5a70-41e1-a8cb-302673b55833	Уменьшить объем данных	f	2	2026-12-28 13:05:11.857684+00
920b0e9c-4707-481e-94cf-40e64f63f1ed	0b0b8830-5a70-41e1-a8cb-302673b55833	Упростить кодирование	f	3	2026-12-28 13:05:11.857684+00
f7147f42-8e20-411b-8216-bb03d8c59bc0	32c3e7d1-6e71-4740-b239-e679d819ef22	R = H + H_max	f	0	2026-12-28 13:05:11.857684+00
747596d7-f1f5-4324-bef6-b4006565ec63	32c3e7d1-6e71-4740-b239-e679d819ef22	R = 1 - H/H_max	t	1	2026-12-28 13:05:11.857684+00
44500a39-51f0-4a58-9316-909cf7017d75	32c3e7d1-6e71-4740-b239-e679d819ef22	R = H × H_max	f	2	2026-12-28 13:05:11.857684+00
9381c531-19a0-4127-9df5-deddbbe0ed0a	32c3e7d1-6e71-4740-b239-e679d819ef22	R = H_max/H + 1	f	3	2026-12-28 13:05:11.857684+00
6499d58d-c690-434f-9bcc-e61d6da9317c	820d87fa-fec4-4d74-ab91-8412956b172e	Для обнаружения и исправления ошибок	t	0	2026-12-28 13:05:11.857684+00
270160c7-38f4-47fb-abd0-27827d4de7dd	820d87fa-fec4-4d74-ab91-8412956b172e	Только для увеличения размера файла	f	1	2026-12-28 13:05:11.857684+00
e08f012c-ed9f-478a-91fe-22933531e90e	820d87fa-fec4-4d74-ab91-8412956b172e	Для удаления контрольных сумм	f	2	2026-12-28 13:05:11.857684+00
e694da3b-4820-4f65-91b9-28d57367f5d3	820d87fa-fec4-4d74-ab91-8412956b172e	Для снижения надёжности передачи	f	3	2026-12-28 13:05:11.857684+00
50b29ec4-663b-4910-b386-03b656f57b6e	82e0a2e4-930c-40b6-aacc-6e08320134ec	128	f	0	2026-12-28 13:05:11.857684+00
63a51338-8e35-47f0-b9b5-9ab67eaeb2f1	82e0a2e4-930c-40b6-aacc-6e08320134ec	256	t	1	2026-12-28 13:05:11.857684+00
45a49561-6b73-433a-92fd-86379b083e32	82e0a2e4-930c-40b6-aacc-6e08320134ec	512	f	2	2026-12-28 13:05:11.857684+00
9640948e-1e8c-40e6-8aff-759ffbed12a2	82e0a2e4-930c-40b6-aacc-6e08320134ec	1024	f	3	2026-12-28 13:05:11.857684+00
0d8fd8c5-792c-4b46-a927-c6e9a94f3e4b	d284fb42-5b69-46ae-ad00-a9c78f0317b2	10 символов	f	0	2026-12-28 13:05:11.857684+00
e32587c5-b5f4-4f45-82f9-3a87e1cc2715	d284fb42-5b69-46ae-ad00-a9c78f0317b2	2 символа (0 и 1)	t	1	2026-12-28 13:05:11.857684+00
320c40f7-306b-47ef-b151-88747057b1ee	d284fb42-5b69-46ae-ad00-a9c78f0317b2	16 символов	f	2	2026-12-28 13:05:11.857684+00
886a94ef-913e-454e-a07c-13245b95739d	d284fb42-5b69-46ae-ad00-a9c78f0317b2	256 символов	f	3	2026-12-28 13:05:11.857684+00
223e9874-5d97-46cf-a8dc-80ae09c4116f	038bc9a0-d66d-4c21-9f46-2d568abd6596	Только в десятичном виде	f	0	2026-12-28 13:05:11.857684+00
a380e971-5fd4-4b65-915e-d770f8d0d201	038bc9a0-d66d-4c21-9f46-2d568abd6596	В двоичном виде	t	1	2026-12-28 13:05:11.857684+00
13e9feb0-825d-4521-811d-559c17f831f4	038bc9a0-d66d-4c21-9f46-2d568abd6596	Только в виде букв	f	2	2026-12-28 13:05:11.857684+00
3b40b81e-f3b8-487e-b370-bfc088f5578f	038bc9a0-d66d-4c21-9f46-2d568abd6596	В виде аналоговой плёнки	f	3	2026-12-28 13:05:11.857684+00
5348dc32-4a72-440f-aaab-62bffa3c5d6e	1b9db9d6-fa00-47d7-8240-6fbf177418cc	Удаление избыточности	f	0	2026-12-28 13:05:11.857684+00
8a55c5c1-87df-4fcd-abdb-25e1955e26bc	1b9db9d6-fa00-47d7-8240-6fbf177418cc	Добавление контрольных бит	t	1	2026-12-28 13:05:11.857684+00
9f4bbec7-6794-4f3a-8bd7-148de6cd953f	1b9db9d6-fa00-47d7-8240-6fbf177418cc	Сжатие данных	f	2	2026-12-28 13:05:11.857684+00
bf5ec37a-a1f5-4e79-9319-365b0087c3fb	1b9db9d6-fa00-47d7-8240-6fbf177418cc	Шифрование	f	3	2026-12-28 13:05:11.857684+00
414cfd01-75fe-4e4a-8fcd-f310e586c625	0fc97c44-a623-4449-82b5-fabf57149557	Код Хэмминга	t	0	2026-12-28 13:05:11.857684+00
7cfa25fb-d363-4ede-9f21-2055c19c9599	0fc97c44-a623-4449-82b5-fabf57149557	ASCII без контрольных бит	f	1	2026-12-28 13:05:11.857684+00
a5f3730b-4fbf-4542-8e6b-99dd371a4fcb	0fc97c44-a623-4449-82b5-fabf57149557	JPEG	f	2	2026-12-28 13:05:11.857684+00
7fca585a-3cdc-4343-a0e6-4f74ebf63bb4	0fc97c44-a623-4449-82b5-fabf57149557	MP3	f	3	2026-12-28 13:05:11.857684+00
01fc3001-d8c4-4c56-9e2e-73b2367b7226	559d46e4-9a2a-4af3-958a-fb78b752e646	Цвет интерфейса	f	0	2026-12-28 13:05:11.857684+00
21e87656-c1cd-4732-b1b0-7e8e0cc9f144	559d46e4-9a2a-4af3-958a-fb78b752e646	Целостность переданных данных	t	1	2026-12-28 13:05:11.857684+00
723bb509-3249-4f34-9aa8-3990aee894d0	559d46e4-9a2a-4af3-958a-fb78b752e646	Размер экрана	f	2	2026-12-28 13:05:11.857684+00
7cb93d64-a965-4fef-aaba-55d3895a5e88	559d46e4-9a2a-4af3-958a-fb78b752e646	Скорость процессора	f	3	2026-12-28 13:05:11.857684+00
405faf01-4fc2-4ea7-82bf-291c6a709571	5249fa5f-56f7-413d-90e6-867160a01315	Без потерь	f	0	2026-12-28 13:05:11.857684+00
5228b942-0c0d-4970-a78a-a59b76c361c2	5249fa5f-56f7-413d-90e6-867160a01315	С потерями	t	1	2026-12-28 13:05:11.857684+00
f3ffcdd8-687e-46bd-bb2e-a39b89270ba4	5249fa5f-56f7-413d-90e6-867160a01315	Обратимое	f	2	2026-12-28 13:05:11.857684+00
d859acb4-82a2-4b33-9fb2-f0b5627d9452	5249fa5f-56f7-413d-90e6-867160a01315	Полное	f	3	2026-12-28 13:05:11.857684+00
c2b0f12c-66ba-4220-ac32-543139b7da90	6545ac6c-cc20-4813-ae4d-f59ac0619860	С потерями	f	0	2026-12-28 13:05:11.857684+00
280287cf-2e8b-457b-aeac-6dd5647c6822	6545ac6c-cc20-4813-ae4d-f59ac0619860	Без потерь	t	1	2026-12-28 13:05:11.857684+00
e660a2e1-765d-402f-b924-b5cef44fcb8f	6545ac6c-cc20-4813-ae4d-f59ac0619860	Необратимому	f	2	2026-12-28 13:05:11.857684+00
b20c96f9-e420-4126-96df-16f67ee23fed	6545ac6c-cc20-4813-ae4d-f59ac0619860	Частичному	f	3	2026-12-28 13:05:11.857684+00
4b6357b1-eb6c-4f17-b7ed-218cf88daeff	d7c5a494-297e-4c74-84e7-6dd4d838790a	LZW	t	0	2026-12-28 13:05:11.857684+00
df701500-4243-4883-afe0-3c408e9e9b67	d7c5a494-297e-4c74-84e7-6dd4d838790a	JPEG	f	1	2026-12-28 13:05:11.857684+00
cbd04dc5-1dcf-45ab-bccb-1bd2c02b530d	d7c5a494-297e-4c74-84e7-6dd4d838790a	MP3	f	2	2026-12-28 13:05:11.857684+00
4e4ab5b4-6352-4597-928b-eb99b0ed5658	d7c5a494-297e-4c74-84e7-6dd4d838790a	MPEG с потерями	f	3	2026-12-28 13:05:11.857684+00
bb3140f0-4d07-420c-b6f8-a78e52baa319	b5ded1b2-510c-41af-8f22-7c8b0319c124	Длинные коды	f	0	2026-12-28 13:05:11.857684+00
c6502b02-4320-4b46-9b1e-c5abddf91bae	b5ded1b2-510c-41af-8f22-7c8b0319c124	Короткие коды	t	1	2026-12-28 13:05:11.857684+00
a0641a7a-fd01-4d7e-83cc-3214ff5ab9b3	b5ded1b2-510c-41af-8f22-7c8b0319c124	Равные коды	f	2	2026-12-28 13:05:11.857684+00
9cca6825-5bb3-4316-aa70-5127f8c9b64f	b5ded1b2-510c-41af-8f22-7c8b0319c124	Случайные коды	f	3	2026-12-28 13:05:11.857684+00
19bb732f-1b1a-4e80-8aad-0ac96ad4aa0f	dc53f8c3-c48f-4381-8903-dfba25035fe8	Частот появления символов	t	0	2026-12-28 13:05:11.857684+00
a48ea1c1-3646-4603-8955-30d687ac6428	dc53f8c3-c48f-4381-8903-dfba25035fe8	Алфавитного порядка	f	1	2026-12-28 13:05:11.857684+00
af5f948b-5c1a-489d-a685-06e7f0a04da5	dc53f8c3-c48f-4381-8903-dfba25035fe8	Размера экрана	f	2	2026-12-28 13:05:11.857684+00
879ff949-614c-4666-b1ba-6f1874d011c9	dc53f8c3-c48f-4381-8903-dfba25035fe8	Случайных чисел	f	3	2026-12-28 13:05:11.857684+00
92b92808-3af8-4612-9df5-4f9eb790e52f	356649fb-678e-41d1-bf82-a5a36129e0e2	Более длинные	t	0	2026-12-28 13:05:11.857684+00
a2bb8970-9e36-4efa-b0b0-eed1d4fcb415	356649fb-678e-41d1-bf82-a5a36129e0e2	Самые короткие	f	1	2026-12-28 13:05:11.857684+00
06e39ade-5d0b-4b5b-858b-fb75494da973	356649fb-678e-41d1-bf82-a5a36129e0e2	Всегда однобитные	f	2	2026-12-28 13:05:11.857684+00
cef64efa-a944-4eb8-80a7-67103e9cdd6a	356649fb-678e-41d1-bf82-a5a36129e0e2	Пустые	f	3	2026-12-28 13:05:11.857684+00
9e66aed3-90fe-4df3-a2f9-0ff9281e88f5	d6bf240d-bcce-4606-bbb5-d1c4dadadb2c	Только от ширины полосы	f	0	2026-12-28 13:05:11.857684+00
c024fbb3-c267-4984-8c9f-fddb051c15e3	d6bf240d-bcce-4606-bbb5-d1c4dadadb2c	Только от отношения сигнал/шум	f	1	2026-12-28 13:05:11.857684+00
18ec2166-0ece-411c-9d50-fdb80848536a	d6bf240d-bcce-4606-bbb5-d1c4dadadb2c	От ширины полосы и отношения сигнал/шум	t	2	2026-12-28 13:05:11.857684+00
df4c9c5d-a056-4290-9bc4-ffe9fac074a5	d6bf240d-bcce-4606-bbb5-d1c4dadadb2c	От длины кабеля	f	3	2026-12-28 13:05:11.857684+00
fb62f570-1c6d-4ca0-a96f-4191cc4ccd8d	ed11aad9-25d1-4f2d-baa4-c65e53f421fa	C = B + S/N	f	0	2026-12-28 13:05:11.857684+00
520d6ac2-6ed9-4173-b999-5905ae0decc4	ed11aad9-25d1-4f2d-baa4-c65e53f421fa	C = B × log₂(1 + S/N)	t	1	2026-12-28 13:05:11.857684+00
db4dd20b-a80b-4f89-8e55-926784c8fd58	ed11aad9-25d1-4f2d-baa4-c65e53f421fa	C = B / S/N	f	2	2026-12-28 13:05:11.857684+00
7b6632fa-7ed7-4661-bc44-a4d05fd49934	ed11aad9-25d1-4f2d-baa4-c65e53f421fa	C = log₂(B × S/N)	f	3	2026-12-28 13:05:11.857684+00
71030351-10e7-4ec2-831c-306117bf0adf	2daba802-d006-4461-8f36-ec992e836a86	В битах в секунду	t	0	2026-12-28 13:05:11.857684+00
2f3f7f00-0afe-417c-8fcd-9d5f02d7a8d5	2daba802-d006-4461-8f36-ec992e836a86	В метрах	f	1	2026-12-28 13:05:11.857684+00
4fe3cb05-c7b5-4e24-ac00-27f701aa9016	2daba802-d006-4461-8f36-ec992e836a86	В байтах площади	f	2	2026-12-28 13:05:11.857684+00
50e42e0f-335c-49e9-a173-1a5b83e64c9b	2daba802-d006-4461-8f36-ec992e836a86	В градусах	f	3	2026-12-28 13:05:11.857684+00
0732d558-9d71-48f1-9c35-cd7f68ab2fcc	35fc5f95-88be-4c41-81c4-437f74594c27	Равна максимальной частоте	f	0	2026-12-28 13:05:11.857684+00
b451f4fc-dbce-4b34-a3ce-31535157a1fb	35fc5f95-88be-4c41-81c4-437f74594c27	Не менее чем в 2 раза больше максимальной частоты	t	1	2026-12-28 13:05:11.857684+00
03e01a32-efa0-4e6b-a1bd-514587c3c03d	35fc5f95-88be-4c41-81c4-437f74594c27	Меньше максимальной частоты	f	2	2026-12-28 13:05:11.857684+00
938488ff-3087-4e68-842f-f511d8dd549c	35fc5f95-88be-4c41-81c4-437f74594c27	В 10 раз больше	f	3	2026-12-28 13:05:11.857684+00
51578162-7f8d-49d2-98d5-3b181fd9a8f7	a964dcc3-1f13-4392-af84-507675571a8a	Не менее 10 кГц	f	0	2026-12-28 13:05:11.857684+00
4539fe9f-daae-4746-bc51-0086a6b29058	a964dcc3-1f13-4392-af84-507675571a8a	Не менее 20 кГц	f	1	2026-12-28 13:05:11.857684+00
80378947-cd81-4c8b-b7b5-e05d165d3459	a964dcc3-1f13-4392-af84-507675571a8a	Не менее 40 кГц	t	2	2026-12-28 13:05:11.857684+00
33c981f7-3863-44fd-9707-c5ad19c8125b	a964dcc3-1f13-4392-af84-507675571a8a	Ровно 1 кГц	f	3	2026-12-28 13:05:11.857684+00
b5619f4e-4e0b-4c25-a21a-55768eea9ff5	100327c1-3dba-47bf-855a-a190d4ebebfb	В цифровой обработке сигналов	t	0	2026-12-28 13:05:11.857684+00
83d500be-9b13-45a3-b2cc-4fb6944875be	100327c1-3dba-47bf-855a-a190d4ebebfb	Только в геометрии	f	1	2026-12-28 13:05:11.857684+00
da815662-04f3-4d81-be21-80b1bb27182f	100327c1-3dba-47bf-855a-a190d4ebebfb	Только в механике	f	2	2026-12-28 13:05:11.857684+00
300aeec5-d58f-4444-8d6f-db34b93e02d3	100327c1-3dba-47bf-855a-a190d4ebebfb	В вычислении объёма куба	f	3	2026-12-28 13:05:11.857684+00
a60df9eb-0af8-48f7-b440-3bce58b9e783	56fd2e74-6d77-4033-889e-18d740910fe3	Правильный ответ	t	0	2026-12-28 14:16:04.098668+00
aa2e1ccf-6d17-461c-ade6-9c5fd4adee59	56fd2e74-6d77-4033-889e-18d740910fe3	Вариант 2	f	1	2026-12-28 14:16:04.098668+00
fc4fe7dc-645b-4551-aa8a-89e187fd3f23	56fd2e74-6d77-4033-889e-18d740910fe3	Вариант 3	f	2	2026-12-28 14:16:04.098668+00
b9aff097-f2fd-4e05-931f-acfdb466d806	56fd2e74-6d77-4033-889e-18d740910fe3	Вариант 4	f	3	2026-12-28 14:16:04.098668+00
58c490ff-7dfd-4f4c-b7b6-9501d26b81e7	46642f57-f879-4f25-93ec-d1de4c675c4e	Вариант 1	f	0	2026-12-28 14:16:04.098668+00
ac4eb107-3d89-4102-893e-b0522af756f6	46642f57-f879-4f25-93ec-d1de4c675c4e	Правильный ответ	t	1	2026-12-28 14:16:04.098668+00
f880b4e7-fe52-44a2-a4d1-b7c59a9d8a2a	46642f57-f879-4f25-93ec-d1de4c675c4e	Вариант 3	f	2	2026-12-28 14:16:04.098668+00
5a05fa39-e3f1-400a-aace-63d69ecea348	46642f57-f879-4f25-93ec-d1de4c675c4e	Вариант 4	f	3	2026-12-28 14:16:04.098668+00
9892d15b-e993-447e-8688-c8a24d8f62b3	16daa28c-eae0-4c0b-9659-37fe8034233d	Вариант 1	f	0	2026-12-28 14:16:04.098668+00
c743bed3-376f-4824-b291-e91026df2f23	16daa28c-eae0-4c0b-9659-37fe8034233d	Вариант 2	f	1	2026-12-28 14:16:04.098668+00
016dad56-ea7a-4fcb-93fd-ad7f64c88483	16daa28c-eae0-4c0b-9659-37fe8034233d	Правильный ответ	t	2	2026-12-28 14:16:04.098668+00
3087e461-7989-40e0-8513-1576722a84ab	16daa28c-eae0-4c0b-9659-37fe8034233d	Вариант 4	f	3	2026-12-28 14:16:04.098668+00
\.


--
-- Data for Name: questions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.questions (id, card_id, slug, question, "position", created_at, question_type, correct_text) FROM stdin;
1dea70af-c4b5-4438-92b9-cc7100596100	c48024aa-93fd-4078-8631-130f7809b476	q1	Какое свойство НЕ характерно для параллелограмма?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
4734a4c6-f5a8-48f1-b106-dae8a72bc07a	c48024aa-93fd-4078-8631-130f7809b476	q2	Если в четырёхугольнике противоположные стороны равны, то это:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
a5e93e05-9cd9-40eb-be39-8f1b5933f8bd	c48024aa-93fd-4078-8631-130f7809b476	q12	Что происходит с диагоналями параллелограмма в точке пересечения?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
d2f71e13-a17f-4587-b59f-7ee869f07329	6a17a92b-5b37-4dce-a069-d38459831526	q3	Чему равна сумма углов прямоугольника?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
c63b0494-67ce-4e2d-bfde-86938cc6500f	6a17a92b-5b37-4dce-a069-d38459831526	q4	Диагонали прямоугольника:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
2ef76ac6-8a74-48ed-be25-7532f681e8dd	6a17a92b-5b37-4dce-a069-d38459831526	q13	Чему равен каждый угол прямоугольника?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
f5f7cd49-80da-454b-a72f-f1600394cd7d	b33a9fa0-85bb-4089-8a37-a3564a2cac80	q5	Чем ромб отличается от параллелограмма?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
fca9866b-c7c4-4998-8761-b38e4c1c949a	b33a9fa0-85bb-4089-8a37-a3564a2cac80	q14	Как расположены диагонали ромба?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
cb0c27e9-d6b4-431d-8ffa-29906c860d4c	b33a9fa0-85bb-4089-8a37-a3564a2cac80	q15	К какому виду четырёхугольников относится ромб?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
80d6fab6-8dee-42b0-906e-40697bddb8a9	47bb943d-8128-4c15-8dd9-bc7807c991cb	q6	В прямоугольном треугольнике катеты равны 3 и 4. Чему равна гипотенуза?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
fee819c2-b8e1-4b07-bc83-a0a40826c4f6	47bb943d-8128-4c15-8dd9-bc7807c991cb	q7	Теорема Пифагора применима только к:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
51ab1ee4-1343-4c49-bafa-d6224546a824	47bb943d-8128-4c15-8dd9-bc7807c991cb	q16	Какая формула выражает теорему Пифагора?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
fb9d5e7e-661f-48a8-9e61-890529aa5017	f7cc9707-d2f5-43af-a13b-30a667165d71	q8	Если стороны треугольника 5, 12, 13, то треугольник:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
329d457e-49b1-4c14-b171-8e0049210cf3	f7cc9707-d2f5-43af-a13b-30a667165d71	q17	Гипотенуза равна 13, один катет равен 5. Чему равен второй катет?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
91313fdf-5488-48a4-9d1a-e5ec11046279	f7cc9707-d2f5-43af-a13b-30a667165d71	q18	Как проверить, что треугольник со сторонами a, b и c прямоугольный?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
186b5a1b-d021-4069-84e0-67a4935e3b4d	c4b736fd-102a-4222-a066-ff066fe44cfb	q9	В какой четверти находится точка (3, -4)?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
836d1abe-7b3a-4c15-8169-457d781759fb	c4b736fd-102a-4222-a066-ff066fe44cfb	q19	Как называется горизонтальная ось декартовой системы координат?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
7bd96153-184a-48b8-ae22-7fa065eb0b53	c4b736fd-102a-4222-a066-ff066fe44cfb	q20	В какой четверти находится точка (-2, 5)?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
f3b1b69c-fecc-4e43-a6a8-79461da425e4	b456760f-4820-4d6d-b75a-b5d6070380da	q10	Чему равен объем куба с ребром 5?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
30e2e497-3b89-4a38-b533-c791e1f0f5d6	b456760f-4820-4d6d-b75a-b5d6070380da	q21	Сколько граней у куба?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
8bcfc4e3-f079-4509-8394-e5619b95aaa6	b456760f-4820-4d6d-b75a-b5d6070380da	q22	Чему равен объём куба с ребром 3?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
cafe28e2-32ab-4e14-a7e2-aca5749398fd	d79148d1-016e-429a-800a-51f8e51fb234	q11	Вектор характеризуется:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
aec1c63c-410c-48b9-b2a1-5137d3c77f60	d79148d1-016e-429a-800a-51f8e51fb234	q23	Чему равны координаты вектора из A(1, 2) в B(4, 6)?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
e30d4584-c35f-4372-8a04-2a7761a0ec69	d79148d1-016e-429a-800a-51f8e51fb234	q24	Чему равна длина вектора с координатами (3, 4)?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
18a684e8-4ec9-45c5-bfa7-88027a358003	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	it-q1	Что такое информация?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
6efebbb1-a55f-46ec-8f7c-ec0959aa2447	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	it-q2	Какое свойство НЕ характерно для информации?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
bf8e3278-c0ef-4b90-a767-072d1eb91c24	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	it-q19	Что означает актуальность информации?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
e4c33652-e4ea-4d01-941a-c4db43538268	38c59da4-d25a-4ca0-8e88-815edc8aaa8f	it-q3	В чем измеряется количество информации?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
118bb5e7-76a6-49c6-ae77-a3b5a33ddec5	38c59da4-d25a-4ca0-8e88-815edc8aaa8f	it-q4	Формула Хартли: I = log₂N, где N — это:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
73160ed3-b7f2-4439-b0fd-c35b59533282	38c59da4-d25a-4ca0-8e88-815edc8aaa8f	it-q20	Сколько бит информации несёт выбор одного из 8 равновероятных событий?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
30b44f59-c45e-4838-9013-1e31a87c5392	941271c6-6b36-4110-a65c-c5dcf8a049ff	it-q5	Сколько бит в одном байте?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
e90093b3-d68c-4315-be87-1a1f9403ff5b	941271c6-6b36-4110-a65c-c5dcf8a049ff	it-q6	Сколько различных значений может представлять 1 байт?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
eaf8bd0a-0069-4cbc-b725-0472d8c6d6bb	941271c6-6b36-4110-a65c-c5dcf8a049ff	it-q21	Сколько бит содержится в двух байтах?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
4b147b67-0526-40f3-9ae2-ac7a4e3b7c1f	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	it-q7	Энтропия Шеннона измеряет:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
d2f777a6-789e-4953-a27a-14cb1b87ce76	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	it-q8	Когда энтропия максимальна?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
9fa9e57e-333f-411a-9c1e-5547a8b7e87f	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	it-q22	Чему равна энтропия при полностью определённом исходе?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
0b0b8830-5a70-41e1-a8cb-302673b55833	f5f5099d-daff-4e53-b666-469b21809fc3	it-q9	Избыточность информации помогает:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
32c3e7d1-6e71-4740-b239-e679d819ef22	f5f5099d-daff-4e53-b666-469b21809fc3	it-q23	Какая формула используется для вычисления избыточности?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
820d87fa-fec4-4d74-ab91-8412956b172e	f5f5099d-daff-4e53-b666-469b21809fc3	it-q24	Для чего в передаваемые данные добавляют избыточность?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
82e0a2e4-930c-40b6-aacc-6e08320134ec	b8bbc7e0-8e73-46b0-95fe-1f9260c8ae92	it-q10	Сколько символов можно закодировать с помощью 8 бит?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
d284fb42-5b69-46ae-ad00-a9c78f0317b2	b8bbc7e0-8e73-46b0-95fe-1f9260c8ae92	it-q11	Двоичное кодирование использует:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
038bc9a0-d66d-4c21-9f46-2d568abd6596	b8bbc7e0-8e73-46b0-95fe-1f9260c8ae92	it-q25	В каком виде компьютер хранит текст, изображения и звук?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
1b9db9d6-fa00-47d7-8240-6fbf177418cc	5ebc7717-129f-4f72-80cc-74736ac69c0a	it-q12	Коды с исправлением ошибок используют:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
0fc97c44-a623-4449-82b5-fabf57149557	5ebc7717-129f-4f72-80cc-74736ac69c0a	it-q26	Какой код является примером кода с исправлением ошибок?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
559d46e4-9a2a-4af3-958a-fb78b752e646	5ebc7717-129f-4f72-80cc-74736ac69c0a	it-q27	Что проверяют контрольные биты в кодах ECC?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
5249fa5f-56f7-413d-90e6-867160a01315	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	it-q13	Какое сжатие используется для изображений JPEG?	0	2026-12-28 13:05:11.857684+00	single_choice	\N
6545ac6c-cc20-4813-ae4d-f59ac0619860	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	it-q14	Алгоритм Хаффмана относится к сжатию:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
d7c5a494-297e-4c74-84e7-6dd4d838790a	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	it-q28	Какой алгоритм выполняет сжатие без потерь?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
b5ded1b2-510c-41af-8f22-7c8b0319c124	77564c81-bfe6-4508-8fb6-3f9b68456a2c	it-q15	В кодировании Хаффмана частые символы получают:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
dc53f8c3-c48f-4381-8903-dfba25035fe8	77564c81-bfe6-4508-8fb6-3f9b68456a2c	it-q29	На основе чего строится дерево Хаффмана?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
356649fb-678e-41d1-bf82-a5a36129e0e2	77564c81-bfe6-4508-8fb6-3f9b68456a2c	it-q30	Какие коды получают редкие символы в алгоритме Хаффмана?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
d6bf240d-bcce-4606-bbb5-d1c4dadadb2c	7c8ac3ed-4938-49f4-a695-fcd51eb7b027	it-q16	Пропускная способность канала зависит от:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
ed11aad9-25d1-4f2d-baa4-c65e53f421fa	7c8ac3ed-4938-49f4-a695-fcd51eb7b027	it-q17	Формула Шеннона для пропускной способности:	1	2026-12-28 13:05:11.857684+00	single_choice	\N
2daba802-d006-4461-8f36-ec992e836a86	7c8ac3ed-4938-49f4-a695-fcd51eb7b027	it-q31	В каких единицах измеряют пропускную способность канала?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
35fc5f95-88be-4c41-81c4-437f74594c27	0b16cc2c-e33e-4b52-af56-64686b046bbb	it-q18	Согласно теореме Найквиста, частота дискретизации должна быть:	0	2026-12-28 13:05:11.857684+00	single_choice	\N
a964dcc3-1f13-4392-af84-507675571a8a	0b16cc2c-e33e-4b52-af56-64686b046bbb	it-q32	Какой должна быть частота дискретизации для сигнала с максимальной частотой 20 кГц?	1	2026-12-28 13:05:11.857684+00	single_choice	\N
100327c1-3dba-47bf-855a-a190d4ebebfb	0b16cc2c-e33e-4b52-af56-64686b046bbb	it-q33	В какой области применяется теорема Найквиста?	2	2026-12-28 13:05:11.857684+00	single_choice	\N
56fd2e74-6d77-4033-889e-18d740910fe3	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	question-1	Первый вопрос по теме	0	2026-12-28 14:16:04.098668+00	single_choice	\N
46642f57-f879-4f25-93ec-d1de4c675c4e	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	question-2	Второй вопрос по теме	1	2026-12-28 14:16:04.098668+00	single_choice	\N
16daa28c-eae0-4c0b-9659-37fe8034233d	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	question-3	Третий вопрос по теме	2	2026-12-28 14:16:04.098668+00	single_choice	\N
f9aae365-b5bb-438f-aa1d-cd82e89cff6f	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	question-1	Автомобиль проехал 120 км за 2 часа с постоянной скоростью. Чему равна его скорость в км/ч? Укажите только число.	0	2026-12-29 16:58:39.722663+00	open_text	60
8476b5cf-06e5-49c5-98e2-d6054e55166a	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	question-2	Как называется физическая величина, являющаяся мерой инертности тела? Напишите одно слово в именительном падеже.	1	2026-12-29 16:58:39.722663+00	open_text	масса
17ed4857-7acc-4520-a836-8e213e205bab	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	question-3	Какой буквой латинского алфавита в механике стандартно обозначается ускорение?	2	2026-12-29 16:58:39.722663+00	open_text	а
\.


--
-- Data for Name: sections; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.sections (id, course_id, slug, name, "position", created_at) FROM stdin;
166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	5bc372a2-a290-4ad3-b451-992965a1040d	quadrilaterals	Четырёхугольники	0	2026-12-28 13:05:11.857684+00
f3709d7f-c8f0-4cd7-9781-ae7ef88ffdcd	5bc372a2-a290-4ad3-b451-992965a1040d	pythagoras	Теорема Пифагора	1	2026-12-28 13:05:11.857684+00
57340cd3-e542-4707-a0e2-c42f3d9c454f	5bc372a2-a290-4ad3-b451-992965a1040d	coordinates	Системы координат	2	2026-12-28 13:05:11.857684+00
fb7424c6-40b1-430f-b620-9a130a502a87	5bc372a2-a290-4ad3-b451-992965a1040d	volumes	Объемные фигуры	3	2026-12-28 13:05:11.857684+00
41d98296-6c47-4678-ad94-8460c492dfd4	5bc372a2-a290-4ad3-b451-992965a1040d	vectors	Векторы	4	2026-12-28 13:05:11.857684+00
e457873d-3210-44e3-87ed-86c6e0fbfb8c	16bcd386-7269-47a9-86c7-60ffade76484	basic_concepts	Основные понятия	0	2026-12-28 13:05:11.857684+00
5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	16bcd386-7269-47a9-86c7-60ffade76484	entropy	Энтропия и избыточность	1	2026-12-28 13:05:11.857684+00
3bc28fee-ec02-4a8e-8b47-e419bfc1c6db	16bcd386-7269-47a9-86c7-60ffade76484	coding	Кодирование информации	2	2026-12-28 13:05:11.857684+00
79d0e7c7-015e-429c-9160-7c6e3c4fc940	16bcd386-7269-47a9-86c7-60ffade76484	compression	Сжатие данных	3	2026-12-28 13:05:11.857684+00
3e44e10c-5453-4941-8223-3da2498c1a22	16bcd386-7269-47a9-86c7-60ffade76484	channel	Каналы передачи	4	2026-12-28 13:05:11.857684+00
796519c4-3cd0-45ce-9e88-f5550934eb73	52573dc0-81ed-42c9-ade7-6af9321ba81a	новый-раздел	Новый раздел	0	2026-12-28 14:16:04.098668+00
96e69d68-43d0-4cb7-91dc-bc9ef555cc85	cfeda7d2-c90a-4075-a547-514b3df61411	кинематика-и-динамика	Кинематика и динамика	0	2026-12-29 16:58:39.722663+00
\.


--
-- Data for Name: test_attempts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.test_attempts (id, user_id, card_id, test_session_id, correct_answers, total_questions, score_percent, answers, created_at) FROM stdin;
0f23a880-b44c-4b87-b77f-e912c6be95ca	83362d01-2b91-4098-a939-7624615d2b8a	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	7c266783-7b0f-492f-aa99-5c24ac31adaa	0	2	0	[{"isCorrect": false, "questionId": "56fd2e74-6d77-4033-889e-18d740910fe3", "answerIndex": 2, "correctIndex": 0}, {"isCorrect": false, "questionId": "46642f57-f879-4f25-93ec-d1de4c675c4e", "answerIndex": 2, "correctIndex": 1}]	2026-12-28 14:16:20.077615+00
82c33b9f-ca98-4eeb-bc72-250d7e9bfb5f	83362d01-2b91-4098-a939-7624615d2b8a	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	533dab6d-58f9-4b7e-b58e-e7987ec14fd0	2	2	100	[{"isCorrect": true, "questionId": "46642f57-f879-4f25-93ec-d1de4c675c4e", "answerIndex": 1, "correctIndex": 1}, {"isCorrect": true, "questionId": "16daa28c-eae0-4c0b-9659-37fe8034233d", "answerIndex": 2, "correctIndex": 2}]	2026-12-28 14:16:28.718151+00
3bc58161-2432-4fbc-8cd9-7e431c1c6f08	f045a00d-97a0-4cbf-8285-782ee40b4579	c48024aa-93fd-4078-8631-130f7809b476	c334a27c-c363-419a-88ba-9ff69c116839	0	2	0	[{"isCorrect": false, "questionId": "4734a4c6-f5a8-48f1-b106-dae8a72bc07a", "answerIndex": 0, "correctIndex": 1}, {"isCorrect": false, "questionId": "1dea70af-c4b5-4438-92b9-cc7100596100", "answerIndex": 0, "correctIndex": 2}]	2026-12-28 14:17:38.496663+00
7a528943-7d0e-4fe9-84fe-01eda4323244	f045a00d-97a0-4cbf-8285-782ee40b4579	c48024aa-93fd-4078-8631-130f7809b476	dbd4bb0c-34da-44d9-8d21-09d78865d081	1	2	50	[{"isCorrect": true, "questionId": "1dea70af-c4b5-4438-92b9-cc7100596100", "answerIndex": 2, "correctIndex": 2}, {"isCorrect": false, "questionId": "4734a4c6-f5a8-48f1-b106-dae8a72bc07a", "answerIndex": 3, "correctIndex": 1}]	2026-12-28 14:17:52.717187+00
9fc58f77-cffd-4760-baf3-d41bb6b3938a	f045a00d-97a0-4cbf-8285-782ee40b4579	c48024aa-93fd-4078-8631-130f7809b476	1b433214-6c92-4711-a4d9-9a449d865ba3	1	2	50	[{"isCorrect": true, "questionId": "a5e93e05-9cd9-40eb-be39-8f1b5933f8bd", "answerIndex": 0, "correctIndex": 0}, {"isCorrect": false, "questionId": "1dea70af-c4b5-4438-92b9-cc7100596100", "answerIndex": 0, "correctIndex": 2}]	2026-12-28 14:18:11.958622+00
d85a9d8b-3d1c-443e-80be-0798a26ed6cd	f045a00d-97a0-4cbf-8285-782ee40b4579	c48024aa-93fd-4078-8631-130f7809b476	3d936f4b-aa95-40ed-8da9-0d89dc5a58d6	2	2	100	[{"isCorrect": true, "questionId": "1dea70af-c4b5-4438-92b9-cc7100596100", "answerIndex": 2, "correctIndex": 2}, {"isCorrect": true, "questionId": "a5e93e05-9cd9-40eb-be39-8f1b5933f8bd", "answerIndex": 0, "correctIndex": 0}]	2026-12-28 14:18:29.826392+00
821e519f-29e6-45d6-8de0-0f75ff0fbca1	f045a00d-97a0-4cbf-8285-782ee40b4579	6a17a92b-5b37-4dce-a069-d38459831526	cb16a6ea-3ffb-44ae-8681-7532d81cca12	2	2	100	[{"isCorrect": true, "questionId": "2ef76ac6-8a74-48ed-be25-7532f681e8dd", "answerIndex": 2, "correctIndex": 2}, {"isCorrect": true, "questionId": "d2f71e13-a17f-4587-b59f-7ee869f07329", "answerIndex": 2, "correctIndex": 2}]	2026-12-28 14:18:43.518839+00
7f983aae-a972-4788-8508-5bd77771bdd8	f045a00d-97a0-4cbf-8285-782ee40b4579	b33a9fa0-85bb-4089-8a37-a3564a2cac80	80397f87-faf5-4651-8cb4-8ede1ecab7b8	2	2	100	[{"isCorrect": true, "questionId": "fca9866b-c7c4-4998-8761-b38e4c1c949a", "answerIndex": 1, "correctIndex": 1}, {"isCorrect": true, "questionId": "cb0c27e9-d6b4-431d-8ffa-29906c860d4c", "answerIndex": 1, "correctIndex": 1}]	2026-12-28 14:18:57.431848+00
19089aaa-cf8c-49e8-bdd8-c372bc88ec26	952a3b90-a44a-461b-963e-8fc6c536b2de	c48024aa-93fd-4078-8631-130f7809b476	3d134c1a-807d-4a4b-99cd-a6a4941371ae	1	2	50	[{"isCorrect": true, "questionId": "4734a4c6-f5a8-48f1-b106-dae8a72bc07a", "answerIndex": 1, "correctIndex": 1}, {"isCorrect": false, "questionId": "1dea70af-c4b5-4438-92b9-cc7100596100", "answerIndex": 0, "correctIndex": 2}]	2026-12-29 10:34:21.947007+00
0b20efe6-862d-4c51-8737-907488a17f4b	952a3b90-a44a-461b-963e-8fc6c536b2de	c48024aa-93fd-4078-8631-130f7809b476	939dc6b9-7f94-49c2-b831-c7db14a89026	2	2	100	[{"isCorrect": true, "questionId": "1dea70af-c4b5-4438-92b9-cc7100596100", "answerIndex": 2, "correctIndex": 2}, {"isCorrect": true, "questionId": "4734a4c6-f5a8-48f1-b106-dae8a72bc07a", "answerIndex": 1, "correctIndex": 1}]	2026-12-29 10:34:31.58518+00
acb769fc-f088-428f-bc43-82a546fdbbc9	952a3b90-a44a-461b-963e-8fc6c536b2de	47bb943d-8128-4c15-8dd9-bc7807c991cb	51919d6f-7bc4-488e-bd4c-66d05ff60594	2	2	100	[{"isCorrect": true, "questionId": "fee819c2-b8e1-4b07-bc83-a0a40826c4f6", "answerIndex": 1, "correctIndex": 1}, {"isCorrect": true, "questionId": "51ab1ee4-1343-4c49-bafa-d6224546a824", "answerIndex": 1, "correctIndex": 1}]	2026-12-29 10:34:41.585242+00
261e0933-945d-4eb1-aacf-32d84fe021e6	952a3b90-a44a-461b-963e-8fc6c536b2de	c4b736fd-102a-4222-a066-ff066fe44cfb	6fb1383c-2e48-4428-8dcc-bf466e4d6c74	1	2	50	[{"isCorrect": true, "questionId": "7bd96153-184a-48b8-ae22-7fa065eb0b53", "answerIndex": 1, "correctIndex": 1}, {"isCorrect": false, "questionId": "836d1abe-7b3a-4c15-8169-457d781759fb", "answerIndex": 0, "correctIndex": 1}]	2026-12-29 10:34:50.374944+00
d677a5a4-c7bf-4059-902e-74afd2f0f44c	952a3b90-a44a-461b-963e-8fc6c536b2de	c4b736fd-102a-4222-a066-ff066fe44cfb	c0a35346-58ae-4a5d-a38c-327df1aaf2e5	1	2	50	[{"isCorrect": false, "questionId": "186b5a1b-d021-4069-84e0-67a4935e3b4d", "answerIndex": 1, "correctIndex": 3}, {"isCorrect": true, "questionId": "836d1abe-7b3a-4c15-8169-457d781759fb", "answerIndex": 1, "correctIndex": 1}]	2026-12-29 10:35:01.462003+00
04981c90-b882-46d4-9edb-27b7b214dd53	952a3b90-a44a-461b-963e-8fc6c536b2de	c4b736fd-102a-4222-a066-ff066fe44cfb	d989acb4-125f-43a8-852d-63045399312f	0	2	0	[{"isCorrect": false, "questionId": "186b5a1b-d021-4069-84e0-67a4935e3b4d", "answerIndex": 2, "correctIndex": 3}, {"isCorrect": false, "questionId": "7bd96153-184a-48b8-ae22-7fa065eb0b53", "answerIndex": 2, "correctIndex": 1}]	2026-12-29 10:35:10.667098+00
27d5194c-6e0c-4482-9017-97011ba3acd9	aa36133e-854b-4c53-9260-bb1d23d274ac	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	5fd1440f-10e2-4906-9452-642a35ae811f	2	2	100	[{"isCorrect": true, "questionId": "bf8e3278-c0ef-4b90-a767-072d1eb91c24", "answerIndex": 0, "correctIndex": 0}, {"isCorrect": true, "questionId": "6efebbb1-a55f-46ec-8f7c-ec0959aa2447", "answerIndex": 2, "correctIndex": 2}]	2026-12-29 10:36:48.878375+00
baed8409-3cfe-4901-8b9b-d87f3f801895	aa36133e-854b-4c53-9260-bb1d23d274ac	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	a1123a9f-2eac-44f7-83ca-080f229eb102	0	2	0	[{"isCorrect": false, "questionId": "d2f777a6-789e-4953-a27a-14cb1b87ce76", "answerIndex": 0, "correctIndex": 1}, {"isCorrect": false, "questionId": "9fa9e57e-333f-411a-9c1e-5547a8b7e87f", "answerIndex": 2, "correctIndex": 0}]	2026-12-29 10:37:00.501422+00
d5a4e4d7-7049-4147-8741-450c3f2da692	aa36133e-854b-4c53-9260-bb1d23d274ac	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	c7351152-5634-4d5b-86ce-528f7ca663dc	0	2	0	[{"isCorrect": false, "questionId": "9fa9e57e-333f-411a-9c1e-5547a8b7e87f", "answerIndex": 1, "correctIndex": 0}, {"isCorrect": false, "questionId": "d2f777a6-789e-4953-a27a-14cb1b87ce76", "answerIndex": 0, "correctIndex": 1}]	2026-12-29 10:37:13.747585+00
2a8a6d35-cbd1-4e68-876f-feead09137ac	aa36133e-854b-4c53-9260-bb1d23d274ac	f5f5099d-daff-4e53-b666-469b21809fc3	c27cbd92-2dd7-4792-b3d1-cd8728e8b219	1	2	50	[{"isCorrect": false, "questionId": "32c3e7d1-6e71-4740-b239-e679d819ef22", "answerIndex": 0, "correctIndex": 1}, {"isCorrect": true, "questionId": "820d87fa-fec4-4d74-ab91-8412956b172e", "answerIndex": 0, "correctIndex": 0}]	2026-12-29 10:37:29.223114+00
e7e96e49-8aa6-43b1-98c6-2af35c346d52	aa36133e-854b-4c53-9260-bb1d23d274ac	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	a3faf6d3-5618-472d-8cbd-0db079fa0ebc	0	2	0	[{"isCorrect": false, "questionId": "d7c5a494-297e-4c74-84e7-6dd4d838790a", "answerIndex": 1, "correctIndex": 0}, {"isCorrect": false, "questionId": "5249fa5f-56f7-413d-90e6-867160a01315", "answerIndex": 0, "correctIndex": 1}]	2026-12-29 10:37:44.983855+00
eecb6f50-be38-4b52-8784-4117bf2e886e	aa36133e-854b-4c53-9260-bb1d23d274ac	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	a22d747e-ec7a-488c-ba27-8e43acd26a92	2	2	100	[{"isCorrect": true, "questionId": "6545ac6c-cc20-4813-ae4d-f59ac0619860", "answerIndex": 1, "correctIndex": 1}, {"isCorrect": true, "questionId": "5249fa5f-56f7-413d-90e6-867160a01315", "answerIndex": 1, "correctIndex": 1}]	2026-12-29 10:37:55.583732+00
31769cdb-109b-47b2-acf2-e6c6e487d4f3	aa36133e-854b-4c53-9260-bb1d23d274ac	77564c81-bfe6-4508-8fb6-3f9b68456a2c	d7216d92-a89a-477a-9a67-7f5abbec4cba	2	2	100	[{"isCorrect": true, "questionId": "dc53f8c3-c48f-4381-8903-dfba25035fe8", "answerIndex": 0, "correctIndex": 0}, {"isCorrect": true, "questionId": "356649fb-678e-41d1-bf82-a5a36129e0e2", "answerIndex": 0, "correctIndex": 0}]	2026-12-29 10:38:04.732533+00
1256ef6f-4294-43ad-a0d7-1d3c84eeaf81	f045a00d-97a0-4cbf-8285-782ee40b4579	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	3edb0df6-42fc-4c47-9ab4-7085a3d3a2f3	0	2	0	[{"isCorrect": false, "questionId": "6efebbb1-a55f-46ec-8f7c-ec0959aa2447", "answerIndex": 1, "correctIndex": 2}, {"isCorrect": false, "questionId": "18a684e8-4ec9-45c5-bfa7-88027a358003", "answerIndex": 2, "correctIndex": 1}]	2026-12-29 10:46:51.073812+00
3fd7e73c-b395-4d4a-9a0c-de2327edbfed	f045a00d-97a0-4cbf-8285-782ee40b4579	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	43434fc0-a58b-41a0-b4c6-a3866d84f0d5	1	2	50	[{"isCorrect": false, "questionId": "6efebbb1-a55f-46ec-8f7c-ec0959aa2447", "answerIndex": 0, "correctIndex": 2}, {"isCorrect": true, "questionId": "bf8e3278-c0ef-4b90-a767-072d1eb91c24", "answerIndex": 0, "correctIndex": 0}]	2026-12-29 10:46:58.979673+00
a8a7299e-7261-4d0f-929b-84558ce277f6	f045a00d-97a0-4cbf-8285-782ee40b4579	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	f02a3c03-9e7e-42b7-ad4f-f8b28860be37	1	2	50	[{"isCorrect": false, "questionId": "9fa9e57e-333f-411a-9c1e-5547a8b7e87f", "answerIndex": 1, "correctIndex": 0}, {"isCorrect": true, "questionId": "d2f777a6-789e-4953-a27a-14cb1b87ce76", "answerIndex": 1, "correctIndex": 1}]	2026-12-29 10:47:16.505612+00
e79deeac-993a-4b4c-9665-b8caa2c9fdc5	f045a00d-97a0-4cbf-8285-782ee40b4579	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	29aceede-4fad-4918-a838-e06a1a2a50d9	1	2	50	[{"isCorrect": true, "answerText": "а", "questionId": "17ed4857-7acc-4520-a836-8e213e205bab", "correctText": "а"}, {"isCorrect": false, "answerText": "инерция", "questionId": "8476b5cf-06e5-49c5-98e2-d6054e55166a", "correctText": "масса"}]	2026-12-29 16:59:19.138177+00
594bcd24-ea29-4361-b6c9-83de557e1790	f045a00d-97a0-4cbf-8285-782ee40b4579	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	cbcfb325-c8be-49d8-bc83-2ebf564609b0	2	2	100	[{"isCorrect": true, "answerText": "60", "questionId": "f9aae365-b5bb-438f-aa1d-cd82e89cff6f", "correctText": "60"}, {"isCorrect": true, "answerText": "масса", "questionId": "8476b5cf-06e5-49c5-98e2-d6054e55166a", "correctText": "масса"}]	2026-12-29 16:59:29.616826+00
d491a701-80df-40ab-b9f5-9537843b5a6b	4cb4f05e-d329-48b0-b5a3-b08e4293b3de	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	b56ea94c-65ff-4dce-a389-20a52b0a4256	2	2	100	[{"isCorrect": true, "answerText": "МасСа", "questionId": "8476b5cf-06e5-49c5-98e2-d6054e55166a", "correctText": "масса"}, {"isCorrect": true, "answerText": "60", "questionId": "f9aae365-b5bb-438f-aa1d-cd82e89cff6f", "correctText": "60"}]	2026-12-30 05:06:42.491533+00
\.


--
-- Data for Name: test_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.test_sessions (id, user_id, course_id, section_id, card_id, question_ids, expires_at, submitted_at, created_at) FROM stdin;
7c266783-7b0f-492f-aa99-5c24ac31adaa	83362d01-2b91-4098-a939-7624615d2b8a	52573dc0-81ed-42c9-ade7-6af9321ba81a	796519c4-3cd0-45ce-9e88-f5550934eb73	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	{56fd2e74-6d77-4033-889e-18d740910fe3,46642f57-f879-4f25-93ec-d1de4c675c4e}	2026-12-28 14:46:16.081+00	2026-12-28 14:16:20.077615+00	2026-12-28 14:16:16.072307+00
533dab6d-58f9-4b7e-b58e-e7987ec14fd0	83362d01-2b91-4098-a939-7624615d2b8a	52573dc0-81ed-42c9-ade7-6af9321ba81a	796519c4-3cd0-45ce-9e88-f5550934eb73	77db5e4a-cbc4-4ced-b8d3-a35035a0c487	{46642f57-f879-4f25-93ec-d1de4c675c4e,16daa28c-eae0-4c0b-9659-37fe8034233d}	2026-12-28 14:46:24.526+00	2026-12-28 14:16:28.718151+00	2026-12-28 14:16:24.525059+00
c334a27c-c363-419a-88ba-9ff69c116839	f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	{4734a4c6-f5a8-48f1-b106-dae8a72bc07a,1dea70af-c4b5-4438-92b9-cc7100596100}	2026-12-28 14:47:35.904+00	2026-12-28 14:17:38.496663+00	2026-12-28 14:17:35.902527+00
dbd4bb0c-34da-44d9-8d21-09d78865d081	f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	{1dea70af-c4b5-4438-92b9-cc7100596100,4734a4c6-f5a8-48f1-b106-dae8a72bc07a}	2026-12-28 14:47:40.634+00	2026-12-28 14:17:52.717187+00	2026-12-28 14:17:40.632081+00
1b433214-6c92-4711-a4d9-9a449d865ba3	f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	{a5e93e05-9cd9-40eb-be39-8f1b5933f8bd,1dea70af-c4b5-4438-92b9-cc7100596100}	2026-12-28 14:48:01.558+00	2026-12-28 14:18:11.958622+00	2026-12-28 14:18:01.555719+00
3d936f4b-aa95-40ed-8da9-0d89dc5a58d6	f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	{1dea70af-c4b5-4438-92b9-cc7100596100,a5e93e05-9cd9-40eb-be39-8f1b5933f8bd}	2026-12-28 14:48:19.727+00	2026-12-28 14:18:29.826392+00	2026-12-28 14:18:19.725645+00
cb16a6ea-3ffb-44ae-8681-7532d81cca12	f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	6a17a92b-5b37-4dce-a069-d38459831526	{2ef76ac6-8a74-48ed-be25-7532f681e8dd,d2f71e13-a17f-4587-b59f-7ee869f07329}	2026-12-28 14:48:35.039+00	2026-12-28 14:18:43.518839+00	2026-12-28 14:18:35.037265+00
80397f87-faf5-4651-8cb4-8ede1ecab7b8	f045a00d-97a0-4cbf-8285-782ee40b4579	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	b33a9fa0-85bb-4089-8a37-a3564a2cac80	{fca9866b-c7c4-4998-8761-b38e4c1c949a,cb0c27e9-d6b4-431d-8ffa-29906c860d4c}	2026-12-28 14:48:48.151+00	2026-12-28 14:18:57.431848+00	2026-12-28 14:18:48.149438+00
3d134c1a-807d-4a4b-99cd-a6a4941371ae	952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	{4734a4c6-f5a8-48f1-b106-dae8a72bc07a,1dea70af-c4b5-4438-92b9-cc7100596100}	2026-12-29 11:04:17.903+00	2026-12-29 10:34:21.947007+00	2026-12-29 10:34:17.898798+00
939dc6b9-7f94-49c2-b831-c7db14a89026	952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	166ecbdd-fd24-4ffa-b5b6-1be2543f17ee	c48024aa-93fd-4078-8631-130f7809b476	{1dea70af-c4b5-4438-92b9-cc7100596100,4734a4c6-f5a8-48f1-b106-dae8a72bc07a}	2026-12-29 11:04:24.16+00	2026-12-29 10:34:31.58518+00	2026-12-29 10:34:24.158513+00
51919d6f-7bc4-488e-bd4c-66d05ff60594	952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	f3709d7f-c8f0-4cd7-9781-ae7ef88ffdcd	47bb943d-8128-4c15-8dd9-bc7807c991cb	{fee819c2-b8e1-4b07-bc83-a0a40826c4f6,51ab1ee4-1343-4c49-bafa-d6224546a824}	2026-12-29 11:04:36.349+00	2026-12-29 10:34:41.585242+00	2026-12-29 10:34:36.348185+00
6fb1383c-2e48-4428-8dcc-bf466e4d6c74	952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	57340cd3-e542-4707-a0e2-c42f3d9c454f	c4b736fd-102a-4222-a066-ff066fe44cfb	{7bd96153-184a-48b8-ae22-7fa065eb0b53,836d1abe-7b3a-4c15-8169-457d781759fb}	2026-12-29 11:04:46.608+00	2026-12-29 10:34:50.374944+00	2026-12-29 10:34:46.605331+00
c0a35346-58ae-4a5d-a38c-327df1aaf2e5	952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	57340cd3-e542-4707-a0e2-c42f3d9c454f	c4b736fd-102a-4222-a066-ff066fe44cfb	{186b5a1b-d021-4069-84e0-67a4935e3b4d,836d1abe-7b3a-4c15-8169-457d781759fb}	2026-12-29 11:04:52.73+00	2026-12-29 10:35:01.462003+00	2026-12-29 10:34:52.728328+00
d989acb4-125f-43a8-852d-63045399312f	952a3b90-a44a-461b-963e-8fc6c536b2de	5bc372a2-a290-4ad3-b451-992965a1040d	57340cd3-e542-4707-a0e2-c42f3d9c454f	c4b736fd-102a-4222-a066-ff066fe44cfb	{186b5a1b-d021-4069-84e0-67a4935e3b4d,7bd96153-184a-48b8-ae22-7fa065eb0b53}	2026-12-29 11:05:03.236+00	2026-12-29 10:35:10.667098+00	2026-12-29 10:35:03.234494+00
5fd1440f-10e2-4906-9452-642a35ae811f	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	e457873d-3210-44e3-87ed-86c6e0fbfb8c	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	{bf8e3278-c0ef-4b90-a767-072d1eb91c24,6efebbb1-a55f-46ec-8f7c-ec0959aa2447}	2026-12-29 11:06:42.632+00	2026-12-29 10:36:48.878375+00	2026-12-29 10:36:42.629621+00
a1123a9f-2eac-44f7-83ca-080f229eb102	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	{d2f777a6-789e-4953-a27a-14cb1b87ce76,9fa9e57e-333f-411a-9c1e-5547a8b7e87f}	2026-12-29 11:06:54.715+00	2026-12-29 10:37:00.501422+00	2026-12-29 10:36:54.714317+00
c7351152-5634-4d5b-86ce-528f7ca663dc	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	{9fa9e57e-333f-411a-9c1e-5547a8b7e87f,d2f777a6-789e-4953-a27a-14cb1b87ce76}	2026-12-29 11:07:05.764+00	2026-12-29 10:37:13.747585+00	2026-12-29 10:37:05.762511+00
c27cbd92-2dd7-4792-b3d1-cd8728e8b219	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	f5f5099d-daff-4e53-b666-469b21809fc3	{32c3e7d1-6e71-4740-b239-e679d819ef22,820d87fa-fec4-4d74-ab91-8412956b172e}	2026-12-29 11:07:26.301+00	2026-12-29 10:37:29.223114+00	2026-12-29 10:37:26.299628+00
a3faf6d3-5618-472d-8cbd-0db079fa0ebc	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	79d0e7c7-015e-429c-9160-7c6e3c4fc940	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	{d7c5a494-297e-4c74-84e7-6dd4d838790a,5249fa5f-56f7-413d-90e6-867160a01315}	2026-12-29 11:07:38.598+00	2026-12-29 10:37:44.983855+00	2026-12-29 10:37:38.594749+00
a22d747e-ec7a-488c-ba27-8e43acd26a92	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	79d0e7c7-015e-429c-9160-7c6e3c4fc940	c4067e29-dfe7-41e4-a664-f20bb6a1ce32	{6545ac6c-cc20-4813-ae4d-f59ac0619860,5249fa5f-56f7-413d-90e6-867160a01315}	2026-12-29 11:07:48.816+00	2026-12-29 10:37:55.583732+00	2026-12-29 10:37:48.815033+00
d7216d92-a89a-477a-9a67-7f5abbec4cba	aa36133e-854b-4c53-9260-bb1d23d274ac	16bcd386-7269-47a9-86c7-60ffade76484	79d0e7c7-015e-429c-9160-7c6e3c4fc940	77564c81-bfe6-4508-8fb6-3f9b68456a2c	{dc53f8c3-c48f-4381-8903-dfba25035fe8,356649fb-678e-41d1-bf82-a5a36129e0e2}	2026-12-29 11:08:00.43+00	2026-12-29 10:38:04.732533+00	2026-12-29 10:38:00.428981+00
3edb0df6-42fc-4c47-9ab4-7085a3d3a2f3	f045a00d-97a0-4cbf-8285-782ee40b4579	16bcd386-7269-47a9-86c7-60ffade76484	e457873d-3210-44e3-87ed-86c6e0fbfb8c	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	{6efebbb1-a55f-46ec-8f7c-ec0959aa2447,18a684e8-4ec9-45c5-bfa7-88027a358003}	2026-12-29 11:16:48.792+00	2026-12-29 10:46:51.073812+00	2026-12-29 10:46:48.787066+00
43434fc0-a58b-41a0-b4c6-a3866d84f0d5	f045a00d-97a0-4cbf-8285-782ee40b4579	16bcd386-7269-47a9-86c7-60ffade76484	e457873d-3210-44e3-87ed-86c6e0fbfb8c	d6e94eef-13c1-4fcb-a9bb-5217be0e2f0c	{6efebbb1-a55f-46ec-8f7c-ec0959aa2447,bf8e3278-c0ef-4b90-a767-072d1eb91c24}	2026-12-29 11:16:53.994+00	2026-12-29 10:46:58.979673+00	2026-12-29 10:46:53.992126+00
f02a3c03-9e7e-42b7-ad4f-f8b28860be37	f045a00d-97a0-4cbf-8285-782ee40b4579	16bcd386-7269-47a9-86c7-60ffade76484	5c4eb213-b05f-4baf-ac0d-4f148f4f6efa	39bc8d9f-7816-4ba9-afcc-6b0f63d99921	{9fa9e57e-333f-411a-9c1e-5547a8b7e87f,d2f777a6-789e-4953-a27a-14cb1b87ce76}	2026-12-29 11:17:09.432+00	2026-12-29 10:47:16.505612+00	2026-12-29 10:47:09.430925+00
29aceede-4fad-4918-a838-e06a1a2a50d9	f045a00d-97a0-4cbf-8285-782ee40b4579	cfeda7d2-c90a-4075-a547-514b3df61411	96e69d68-43d0-4cb7-91dc-bc9ef555cc85	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	{17ed4857-7acc-4520-a836-8e213e205bab,8476b5cf-06e5-49c5-98e2-d6054e55166a}	2026-12-29 17:29:05.587+00	2026-12-29 16:59:19.138177+00	2026-12-29 16:59:05.582789+00
cbcfb325-c8be-49d8-bc83-2ebf564609b0	f045a00d-97a0-4cbf-8285-782ee40b4579	cfeda7d2-c90a-4075-a547-514b3df61411	96e69d68-43d0-4cb7-91dc-bc9ef555cc85	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	{f9aae365-b5bb-438f-aa1d-cd82e89cff6f,8476b5cf-06e5-49c5-98e2-d6054e55166a}	2026-12-29 17:29:24.24+00	2026-12-29 16:59:29.616826+00	2026-12-29 16:59:24.238905+00
b56ea94c-65ff-4dce-a389-20a52b0a4256	4cb4f05e-d329-48b0-b5a3-b08e4293b3de	cfeda7d2-c90a-4075-a547-514b3df61411	96e69d68-43d0-4cb7-91dc-bc9ef555cc85	2abf2087-9f91-4ada-a40a-0b45bdcf2e36	{8476b5cf-06e5-49c5-98e2-d6054e55166a,f9aae365-b5bb-438f-aa1d-cd82e89cff6f}	2026-12-30 05:36:30.765+00	2026-12-30 05:06:42.491533+00	2026-12-30 05:06:30.757742+00
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, username, email, password_hash, role, created_at, updated_at) FROM stdin;
f045a00d-97a0-4cbf-8285-782ee40b4579	Иванов	s65li@mail.ru	$2a$10$3jYXde1w.t4byoONOnSLdeZ9adB1P5n6E4Ou6DK3VyopdwYjBOjgC	student	2026-12-28 14:17:23.309456+00	2026-12-28 14:17:23.309456+00
952a3b90-a44a-461b-963e-8fc6c536b2de	Андреев	73ok73@gmail.com	$2a$10$odGpdoRD6HI2LC/BPCWM7.nuamw7gf/VOx6UJZTeHcPV6muQbqxCW	student	2026-12-29 10:33:56.622212+00	2026-12-29 10:33:56.622212+00
aa36133e-854b-4c53-9260-bb1d23d274ac	Петров	173vi173@gmail.com	$2a$10$cLv2XUctiOH/we1V9qGZC.p0f4XLUZE6KXjaxEiQlE/mZhiEVnmTC	student	2026-12-29 10:36:35.097077+00	2026-12-29 10:36:35.097077+00
3a1fca3e-3ffc-4394-89cb-066e4d3c425d	student	student@cardep.local	$2a$10$JBq7SGLwfnsvFes1VR.2l.bkLY2iqK5WJOMQ1iPHp8J/HVxoNcHfe	student	2026-12-28 13:05:11.857684+00	2026-12-28 13:05:11.857684+00
0a708b7f-621c-4c94-9d78-0e74a61c1094	teacher	teacher@cardep.local	$2a$10$ilodEwD.btxu6DV8kanuDOivy0eEo3YPIR.OsgIMVNH2hG4rAQKl.	teacher	2026-12-28 13:05:11.857684+00	2026-12-28 13:05:11.857684+00
83362d01-2b91-4098-a939-7624615d2b8a	admin	admin@cardep.local	$2a$10$2MZkTxgbFNA7aAoODTqsuuiNheJNhgmO0Ju6BDBnv9s22yyDr0el2	admin	2026-12-28 13:05:11.857684+00	2026-12-28 13:05:11.857684+00
4cb4f05e-d329-48b0-b5a3-b08e4293b3de	teacher2	teacher2@card.ru	$2a$10$ImXFRtEr83W8v7D1IxWWv.VZSHDxBNXBLSoCUvXBHIm8R3g1FeIy2	teacher	2026-12-29 17:02:05.964443+00	2026-12-29 17:02:31.347858+00
\.


--
-- Name: card_progress card_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.card_progress
    ADD CONSTRAINT card_progress_pkey PRIMARY KEY (user_id, card_id);


--
-- Name: cards cards_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cards
    ADD CONSTRAINT cards_pkey PRIMARY KEY (id);


--
-- Name: cards cards_section_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cards
    ADD CONSTRAINT cards_section_id_slug_key UNIQUE (section_id, slug);


--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);


--
-- Name: courses courses_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_slug_key UNIQUE (slug);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (user_id, course_id);


--
-- Name: question_options question_options_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.question_options
    ADD CONSTRAINT question_options_pkey PRIMARY KEY (id);


--
-- Name: questions questions_card_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_card_id_slug_key UNIQUE (card_id, slug);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: sections sections_course_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_course_id_slug_key UNIQUE (course_id, slug);


--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_pkey PRIMARY KEY (id);


--
-- Name: test_attempts test_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_pkey PRIMARY KEY (id);


--
-- Name: test_attempts test_attempts_test_session_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_test_session_id_key UNIQUE (test_session_id);


--
-- Name: test_sessions test_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_sessions
    ADD CONSTRAINT test_sessions_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: idx_attempts_user_card; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_attempts_user_card ON public.test_attempts USING btree (user_id, card_id);


--
-- Name: idx_cards_section_position; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_cards_section_position ON public.cards USING btree (section_id, "position");


--
-- Name: idx_courses_created_by; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_courses_created_by ON public.courses USING btree (created_by);


--
-- Name: idx_enrollments_course; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_enrollments_course ON public.enrollments USING btree (course_id, user_id);


--
-- Name: idx_progress_user_course; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_progress_user_course ON public.card_progress USING btree (user_id, course_id);


--
-- Name: idx_questions_card_position; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_questions_card_position ON public.questions USING btree (card_id, "position");


--
-- Name: idx_sections_course_position; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sections_course_position ON public.sections USING btree (course_id, "position");


--
-- Name: idx_test_sessions_active; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_test_sessions_active ON public.test_sessions USING btree (user_id, card_id, submitted_at, expires_at);


--
-- Name: card_progress card_progress_card_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.card_progress
    ADD CONSTRAINT card_progress_card_id_fkey FOREIGN KEY (card_id) REFERENCES public.cards(id) ON DELETE CASCADE;


--
-- Name: card_progress card_progress_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.card_progress
    ADD CONSTRAINT card_progress_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: card_progress card_progress_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.card_progress
    ADD CONSTRAINT card_progress_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE;


--
-- Name: card_progress card_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.card_progress
    ADD CONSTRAINT card_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: cards cards_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cards
    ADD CONSTRAINT cards_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE;


--
-- Name: courses courses_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: enrollments enrollments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: enrollments enrollments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: question_options question_options_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.question_options
    ADD CONSTRAINT question_options_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: questions questions_card_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_card_id_fkey FOREIGN KEY (card_id) REFERENCES public.cards(id) ON DELETE CASCADE;


--
-- Name: sections sections_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: test_attempts test_attempts_card_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_card_id_fkey FOREIGN KEY (card_id) REFERENCES public.cards(id) ON DELETE CASCADE;


--
-- Name: test_attempts test_attempts_test_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_test_session_id_fkey FOREIGN KEY (test_session_id) REFERENCES public.test_sessions(id) ON DELETE SET NULL;


--
-- Name: test_attempts test_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_attempts
    ADD CONSTRAINT test_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: test_sessions test_sessions_card_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_sessions
    ADD CONSTRAINT test_sessions_card_id_fkey FOREIGN KEY (card_id) REFERENCES public.cards(id) ON DELETE CASCADE;


--
-- Name: test_sessions test_sessions_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_sessions
    ADD CONSTRAINT test_sessions_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: test_sessions test_sessions_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_sessions
    ADD CONSTRAINT test_sessions_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE CASCADE;


--
-- Name: test_sessions test_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.test_sessions
    ADD CONSTRAINT test_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict z7C12wHo8T5aP1tf6bk3HPdGC4chcycgUWC1OdgWz0Xyb6PGFPKeT6Oc1L8ubSi

