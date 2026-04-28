--
-- PostgreSQL database dump — Huda App
--

-- إنشاء القاعدة تلقائياً (شغّل هذا الملف على postgres مباشرة)
-- psql -U postgres -f backup_huda.sql

-- حذف القاعدة لو موجودة وإعادة إنشائها
DROP DATABASE IF EXISTS huda;
CREATE DATABASE huda WITH ENCODING 'UTF8' LC_COLLATE = 'en_US.UTF-8' LC_CTYPE = 'en_US.UTF-8' TEMPLATE template0;

-- الاتصال بالقاعدة الجديدة
\connect huda

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- Name: update_updated_at(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION public.update_updated_at() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin_reports; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.admin_reports (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    generated_by uuid NOT NULL,
    type text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    period_from timestamp with time zone,
    period_to timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_reports_type_check CHECK ((type = ANY (ARRAY['daily_visitors'::text, 'emergency_summary'::text, 'tawaf_stats'::text, 'crowd_heatmap'::text, 'route_usage'::text])))
);


ALTER TABLE public.admin_reports OWNER TO postgres;

--
-- Name: admin_zones; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.admin_zones (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    name_ar text NOT NULL,
    name_en text,
    type text NOT NULL,
    polygon jsonb NOT NULL,
    floor integer DEFAULT 0 NOT NULL,
    color text DEFAULT '#FF0000'::text,
    drawn_by uuid NOT NULL,
    valid_from timestamp with time zone DEFAULT now(),
    valid_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT admin_zones_type_check CHECK ((type = ANY (ARRAY['male_only'::text, 'female_only'::text, 'vip'::text, 'restricted'::text, 'prayer_area'::text, 'emergency_exit'::text, 'first_aid'::text])))
);


ALTER TABLE public.admin_zones OWNER TO postgres;

--
-- Name: azkar; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.azkar (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    text_ar text NOT NULL,
    text_en text,
    occasion text NOT NULL,
    lap_number integer,
    audio_url text,
    repeat_count integer DEFAULT 1 NOT NULL,
    order_index integer DEFAULT 0 NOT NULL,
    CONSTRAINT azkar_occasion_check CHECK ((occasion = ANY (ARRAY['tawaf'::text, 'sai'::text, 'jamarat'::text, 'general'::text, 'morning'::text, 'evening'::text, 'entry'::text, 'exit'::text])))
);


ALTER TABLE public.azkar OWNER TO postgres;

--
-- Name: crowd_status; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.crowd_status (
    id integer NOT NULL,
    zone character varying(100) NOT NULL,
    zone_ar character varying(100) NOT NULL,
    pct integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT crowd_status_pct_check CHECK (((pct >= 0) AND (pct <= 100)))
);


ALTER TABLE public.crowd_status OWNER TO postgres;

--
-- Name: crowd_status_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.crowd_status_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.crowd_status_id_seq OWNER TO postgres;

--
-- Name: crowd_status_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.crowd_status_id_seq OWNED BY public.crowd_status.id;


--
-- Name: emergency_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.emergency_requests (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    floor integer DEFAULT 0 NOT NULL,
    description text,
    media_url text,
    status text DEFAULT 'pending'::text NOT NULL,
    assigned_staff uuid,
    assigned_at timestamp with time zone,
    resolved_at timestamp with time zone,
    response_notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT emergency_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'assigned'::text, 'en_route'::text, 'on_scene'::text, 'resolved'::text, 'false_alarm'::text]))),
    CONSTRAINT emergency_requests_type_check CHECK ((type = ANY (ARRAY['medical'::text, 'security'::text, 'lost_person'::text, 'lost_child'::text, 'fire'::text, 'crowd'::text, 'other'::text])))
);


ALTER TABLE public.emergency_requests OWNER TO postgres;

--
-- Name: group_members; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.group_members (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    group_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT group_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text])))
);


ALTER TABLE public.group_members OWNER TO postgres;

--
-- Name: group_messages; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.group_messages (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    group_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    content text NOT NULL,
    type text DEFAULT 'text'::text NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    is_deleted boolean DEFAULT false NOT NULL,
    CONSTRAINT group_messages_type_check CHECK ((type = ANY (ARRAY['text'::text, 'location'::text, 'alert'::text])))
);


ALTER TABLE public.group_messages OWNER TO postgres;

--
-- Name: groups; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.groups (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    owner_id uuid NOT NULL,
    max_members integer DEFAULT 20 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


ALTER TABLE public.groups OWNER TO postgres;

--
-- Name: maintenance_reports; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.maintenance_reports (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    reported_by uuid NOT NULL,
    category text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    floor integer DEFAULT 0 NOT NULL,
    description text,
    estimated_end timestamp with time zone,
    status text DEFAULT 'active'::text NOT NULL,
    handled_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT maintenance_reports_category_check CHECK ((category = ANY (ARRAY['route_blocked'::text, 'facility_broken'::text, 'escalator_down'::text, 'elevator_down'::text, 'cleaning'::text, 'construction'::text]))),
    CONSTRAINT maintenance_reports_status_check CHECK ((status = ANY (ARRAY['active'::text, 'resolved'::text])))
);


ALTER TABLE public.maintenance_reports OWNER TO postgres;

--
-- Name: pois; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.pois (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    name_ar text NOT NULL,
    name_en text,
    category text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    floor integer DEFAULT 0 NOT NULL,
    gender text DEFAULT 'all'::text NOT NULL,
    icon text,
    color text DEFAULT '#1B5E3B'::text,
    is_active boolean DEFAULT true NOT NULL,
    added_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pois_gender_check CHECK ((gender = ANY (ARRAY['all'::text, 'male'::text, 'female'::text])))
);


ALTER TABLE public.pois OWNER TO postgres;

--
-- Name: ritual_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ritual_sessions (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    type text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    laps_done integer DEFAULT 0 NOT NULL,
    total_laps integer DEFAULT 7 NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    notes text,
    CONSTRAINT ritual_sessions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text, 'cancelled'::text]))),
    CONSTRAINT ritual_sessions_type_check CHECK ((type = ANY (ARRAY['tawaf'::text, 'sai'::text, 'jamarat'::text])))
);


ALTER TABLE public.ritual_sessions OWNER TO postgres;

--
-- Name: routing_edges; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.routing_edges (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    from_node text NOT NULL,
    to_node text NOT NULL,
    distance double precision NOT NULL,
    is_bidirectional boolean DEFAULT true NOT NULL,
    is_blocked boolean DEFAULT false NOT NULL,
    blocked_reason text
);


ALTER TABLE public.routing_edges OWNER TO postgres;

--
-- Name: routing_nodes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.routing_nodes (
    id text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    floor integer DEFAULT 0 NOT NULL,
    node_type text DEFAULT 'path'::text NOT NULL,
    gender text DEFAULT 'all'::text NOT NULL,
    is_blocked boolean DEFAULT false NOT NULL,
    CONSTRAINT routing_nodes_gender_check CHECK ((gender = ANY (ARRAY['all'::text, 'male'::text, 'female'::text]))),
    CONSTRAINT routing_nodes_node_type_check CHECK ((node_type = ANY (ARRAY['path'::text, 'stairs'::text, 'elevator'::text, 'gate'::text, 'area'::text])))
);


ALTER TABLE public.routing_nodes OWNER TO postgres;

--
-- Name: security_alerts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.security_alerts (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    issued_by uuid NOT NULL,
    type text NOT NULL,
    title_ar text NOT NULL,
    title_en text,
    message_ar text NOT NULL,
    message_en text,
    target text DEFAULT 'all'::text NOT NULL,
    target_id uuid,
    lat double precision,
    lng double precision,
    radius_m double precision,
    valid_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT security_alerts_target_check CHECK ((target = ANY (ARRAY['all'::text, 'group'::text, 'region'::text]))),
    CONSTRAINT security_alerts_type_check CHECK ((type = ANY (ARRAY['route_closed'::text, 'area_restricted'::text, 'crowd_warning'::text, 'general_announcement'::text])))
);


ALTER TABLE public.security_alerts OWNER TO postgres;

--
-- Name: staff; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.staff (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    department text NOT NULL,
    badge_number text NOT NULL,
    full_name text NOT NULL,
    rank text,
    region text,
    is_on_duty boolean DEFAULT false NOT NULL,
    shift_start time without time zone,
    shift_end time without time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT staff_department_check CHECK ((department = ANY (ARRAY['admin'::text, 'security'::text, 'emergency'::text, 'maintenance'::text, 'guidance'::text])))
);


ALTER TABLE public.staff OWNER TO postgres;

--
-- Name: staff_permissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.staff_permissions (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    staff_id uuid NOT NULL,
    permission text NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT staff_permissions_permission_check CHECK ((permission = ANY (ARRAY['view_all_users'::text, 'view_locations'::text, 'manage_pois'::text, 'draw_zones'::text, 'block_routes'::text, 'handle_emergency'::text, 'send_alerts'::text, 'manage_staff'::text, 'view_reports'::text, 'full_control'::text])))
);


ALTER TABLE public.staff_permissions OWNER TO postgres;

--
-- Name: user_locations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_locations (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    user_id uuid NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    altitude double precision,
    floor integer DEFAULT 0 NOT NULL,
    heading double precision,
    accuracy double precision,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_locations OWNER TO postgres;

--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    phone text NOT NULL,
    name text,
    nationality text,
    language text DEFAULT 'ar'::text NOT NULL,
    user_type text DEFAULT 'visitor'::text NOT NULL,
    permit_number text,
    gender text,
    hotel_lat double precision,
    hotel_lng double precision,
    hotel_name text,
    avatar_url text,
    push_token text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT users_gender_check CHECK ((gender = ANY (ARRAY['male'::text, 'female'::text]))),
    CONSTRAINT users_user_type_check CHECK ((user_type = ANY (ARRAY['hajj'::text, 'umrah'::text, 'visitor'::text])))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: crowd_status id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.crowd_status ALTER COLUMN id SET DEFAULT nextval('public.crowd_status_id_seq'::regclass);


--
-- Data for Name: admin_reports; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.admin_reports (id, generated_by, type, data, period_from, period_to, created_at) FROM stdin;
\.


--
-- Data for Name: admin_zones; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.admin_zones (id, name_ar, name_en, type, polygon, floor, color, drawn_by, valid_from, valid_until, created_at, is_active) FROM stdin;
\.


--
-- Data for Name: azkar; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.azkar (id, text_ar, text_en, occasion, lap_number, audio_url, repeat_count, order_index) FROM stdin;
d85dd744-11e5-4856-8518-0c47ef2c63de	بِسْمِ اللَّهِ وَاللَّهُ أَكْبَرُ	In the name of Allah, Allah is the Greatest	tawaf	1	\N	1	1
ec8e0927-80bb-4341-96c2-66ab61534064	سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ	\N	tawaf	\N	\N	1	3
123a348d-f5a8-454c-85e5-9cea8dd61541	رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ	\N	tawaf	\N	\N	1	4
bd431723-2518-453e-9abe-96002a8abe53	إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ	\N	sai	1	\N	1	1
4ebf0ceb-1a4f-4732-99f6-8cc059ca57f5	لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ	\N	sai	\N	\N	3	2
\.


--
-- Data for Name: crowd_status; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.crowd_status (id, zone, zone_ar, pct, updated_at) FROM stdin;
10	tawaf	المطاف	70	2026-04-23 20:45:27.368893+00
11	masaa	المسعى	55	2026-04-23 20:45:27.368893+00
12	gates	البوابات	35	2026-04-23 20:45:27.368893+00
\.


--
-- Data for Name: emergency_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.emergency_requests (id, user_id, type, lat, lng, floor, description, media_url, status, assigned_staff, assigned_at, resolved_at, response_notes, created_at) FROM stdin;
e21159d2-abea-4a59-b386-ae734448edcd	a1000000-0000-0000-0000-000000000004	medical	21.422	39.825	1	حاج مسن يشكو من دوخة وإرهاق شديد في الطابق الأول قرب مصلى النساء	\N	pending	\N	\N	\N	\N	2026-04-23 02:13:02.747835+00
\.


--
-- Data for Name: group_members; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.group_members (id, group_id, user_id, role, joined_at, is_active) FROM stdin;
948fb409-c52f-4e95-8320-8ee87834ca9f	d1000000-0000-0000-0000-000000000001	a1000000-0000-0000-0000-000000000002	member	2026-04-23 02:13:02.703964+00	t
a084a29c-3993-4797-800f-3721fa6616ed	d1000000-0000-0000-0000-000000000001	a1000000-0000-0000-0000-000000000003	member	2026-04-23 02:13:02.703964+00	t
23bf1fd4-46cf-44ef-8d3f-e4f6be16e4f7	d1000000-0000-0000-0000-000000000002	a1000000-0000-0000-0000-000000000005	owner	2026-04-23 02:13:02.703964+00	t
0ea238d1-b568-40ef-9d66-368672f23016	d1000000-0000-0000-0000-000000000002	a1000000-0000-0000-0000-000000000007	member	2026-04-23 02:13:02.703964+00	t
92ee4d87-56cd-4ae2-ba41-851941cb9361	d1000000-0000-0000-0000-000000000001	a1000000-0000-0000-0000-000000000001	owner	2026-04-23 02:13:02.703964+00	f
\.


--
-- Data for Name: group_messages; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.group_messages (id, group_id, sender_id, content, type, sent_at, is_deleted) FROM stdin;
\.


--
-- Data for Name: groups; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.groups (id, name, code, owner_id, max_members, created_at, is_active) FROM stdin;
d1000000-0000-0000-0000-000000000001	عائلة العمري - حج 2024	123456	a1000000-0000-0000-0000-000000000001	10	2026-04-23 02:13:02.695897+00	t
d1000000-0000-0000-0000-000000000002	مجموعة الحجاج الباكستانيين	789012	a1000000-0000-0000-0000-000000000005	20	2026-04-23 02:13:02.695897+00	t
\.


--
-- Data for Name: maintenance_reports; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.maintenance_reports (id, reported_by, category, lat, lng, floor, description, estimated_end, status, handled_by, created_at) FROM stdin;
\.


--
-- Data for Name: pois; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.pois (id, name_ar, name_en, category, lat, lng, floor, gender, icon, color, is_active, added_by, created_at) FROM stdin;
909b2a4a-d235-4113-9c0e-4a06764c68cc	الكعبة المشرفة	Kaaba	عبادة	21.42251	39.82616	0	all	🕋	#C9A227	t	\N	2026-04-28 07:28:38.971009+00
1fe2b75b-527e-4dbd-9e3e-d4c2fbc5c51f	بئر زمزم	Zamzam Well	خدمات	21.423	39.8265	0	all	💧	#38bdf8	t	\N	2026-04-28 07:28:38.971009+00
e444d821-f12d-40c7-92b3-6432b1705f72	الصفا والمروة	Safa and Marwa	عبادة	21.4246	39.8278	0	all	🚶	#a78bfa	t	\N	2026-04-28 07:28:38.971009+00
352ba8b9-b577-4310-84e0-842152502f81	باب الملك عبدالعزيز	King Abdulaziz Gate	بوابات	21.4201	39.8244	0	all	🚪	#f97316	t	\N	2026-04-28 07:28:38.971009+00
541307be-77a9-444d-8e6e-5a5f38b64438	باب الملك فهد	King Fahd Gate	بوابات	21.4235	39.8235	0	all	🚪	#f97316	t	\N	2026-04-28 07:28:38.971009+00
45bb1176-a976-4796-9569-7ab19b32bf16	عيادة الطوارئ	Emergency Clinic	طوارئ	21.424	39.829	0	all	🏥	#ef4444	t	\N	2026-04-28 07:28:38.971009+00
e66ca762-a81a-4cc3-b9d3-8a85c404ff6a	دورات المياه	Restrooms	خدمات	21.421	39.825	0	all	🚻	#6b7280	t	\N	2026-04-28 07:28:38.971009+00
36a96e8a-b478-47ab-bbf8-e6d4c2ec6beb	مكتب الإرشاد	Information Desk	خدمات	21.4218	39.827	0	all	📋	#22c55e	t	\N	2026-04-28 07:28:38.971009+00
1cfda7c2-67ef-496c-9de4-a3c0be4b199d	مصلى النساء	Women Prayer Area	عبادة	21.422	39.826	0	all	🙏	#ec4899	t	\N	2026-04-28 07:28:38.971009+00
63bb85fb-0f3c-4cc8-832d-7e6a67216530	موقف الحافلات	Bus Stop	خدمات	21.419	39.822	0	all	🚌	#0ea5e9	t	\N	2026-04-28 07:28:38.971009+00
920491fb-68b3-4459-93f6-95b260adb788	الكعبة المشرفة	Kaaba	عبادة	21.42251	39.82616	0	all	🕋	#C9A227	t	\N	2026-04-28 07:30:48.931584+00
e03b4d16-f009-4832-b0ce-0d14fe2ebfe2	بئر زمزم	Zamzam Well	خدمات	21.423	39.8265	0	all	💧	#38bdf8	t	\N	2026-04-28 07:30:48.931584+00
6c5d9302-6732-401a-aa3f-6ac24a9f696c	الصفا والمروة	Safa and Marwa	عبادة	21.4246	39.8278	0	all	🚶	#a78bfa	t	\N	2026-04-28 07:30:48.931584+00
629e3a6d-ccaf-487a-9212-de4a3616d209	باب الملك عبدالعزيز	King Abdulaziz Gate	بوابات	21.4201	39.8244	0	all	🚪	#f97316	t	\N	2026-04-28 07:30:48.931584+00
6c95cfaa-cbd1-4fac-9683-41a075e12a46	باب الملك فهد	King Fahd Gate	بوابات	21.4235	39.8235	0	all	🚪	#f97316	t	\N	2026-04-28 07:30:48.931584+00
ad4c59c4-200d-4db9-98a8-955e38588c6c	عيادة الطوارئ	Emergency Clinic	طوارئ	21.424	39.829	0	all	🏥	#ef4444	t	\N	2026-04-28 07:30:48.931584+00
587c7cd2-09d4-4274-853e-eb748ff5df57	دورات المياه	Restrooms	خدمات	21.421	39.825	0	all	🚻	#6b7280	t	\N	2026-04-28 07:30:48.931584+00
3a712add-9594-4603-a387-ea8a61583e5a	مكتب الإرشاد	Information Desk	خدمات	21.4218	39.827	0	all	📋	#22c55e	t	\N	2026-04-28 07:30:48.931584+00
ae062ee2-1cd4-49e6-b9ca-3b6c6703421e	مصلى النساء	Women Prayer Area	عبادة	21.422	39.826	0	all	🙏	#ec4899	t	\N	2026-04-28 07:30:48.931584+00
5d64009d-2b89-4191-ab48-21202518dd01	موقف الحافلات	Bus Stop	خدمات	21.419	39.822	0	all	🚌	#0ea5e9	t	\N	2026-04-28 07:30:48.931584+00
c5428603-14ea-5652-bbe4-d1974cdca1d1	الكعبة المشرفة	The Holy Kaaba	poi	21.422487	39.826206	0	all	mosque	#1B5E3B	t	\N	2026-04-26 00:21:29.916665+00
e3179968-dee8-5b56-96bc-19ecddee0a23	حجر إسماعيل	Hijr Ismail	poi	21.42285	39.82615	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.922114+00
d6e7c506-f6f9-59f2-8b89-32428169d3e3	المطاف الشمالي	Mataf North	poi	21.422874	39.826519	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.923229+00
a59dd88c-2cb7-58d6-83bb-49675cfb8e30	المطاف الجنوبي	Mataf South	poi	21.42216	39.826159	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.924445+00
93d9d40f-7e46-56e8-a89a-2c715c1c5b08	المطاف الشرقي	Mataf East	poi	21.422408	39.826537	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.925612+00
d72c9749-3b6d-533b-8deb-83932ac43519	المطاف الغربي	Mataf West	poi	21.422493	39.82577	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.92679+00
3e83b1f5-f7aa-5e83-9e39-9844eefd5766	المطاف ش.ش	Mataf NE	poi	21.422874	39.826519	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.927931+00
10a17911-6617-5bf5-be43-8f1bb2960c35	المطاف ش.غ	Mataf NW	poi	21.422832	39.825899	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.928952+00
fbbc4e6c-54d8-537a-8e79-2ef731a9c055	المطاف ج.ش	Mataf SE	poi	21.422214	39.826519	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.93013+00
160c0c20-fd6f-5233-b615-128114d07cd6	المطاف ج.غ	Mataf SW	poi	21.422321	39.825899	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.931191+00
b094e652-a2b6-5e50-8a20-bdcdad0a4277	المطاف الأول - شمال	Mataf F1 North	poi	21.42282	39.82616	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.932283+00
c10dc548-bd6a-54ac-868d-9771657367ec	المطاف الأول - جنوب	Mataf F1 South	poi	21.4222	39.82616	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.93326+00
9d133138-0432-56f3-8f10-e5d82975456d	المطاف الأول - شرق	Mataf F1 East	poi	21.42251	39.82658	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.934257+00
75901e4c-b229-5835-b021-929ddf300281	المطاف الأول - غرب	Mataf F1 West	poi	21.42251	39.82574	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.935241+00
d30ca0d2-d2d9-5e24-954f-a38a598b9ae3	المطاف الثاني - شمال	Mataf F2 North	poi	21.42282	39.82616	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.936242+00
bc102f75-e803-5415-83c1-cc8876b1e579	المطاف الثاني - جنوب	Mataf F2 South	poi	21.4222	39.82616	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.937297+00
ef763bb5-2c53-5201-9d92-fa8532d5f370	المطاف الثاني - شرق	Mataf F2 East	poi	21.42251	39.82658	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.938426+00
5cc94a73-2b13-536c-87bf-f9d1956f8372	المطاف الثاني - غرب	Mataf F2 West	poi	21.42251	39.82574	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.939589+00
c2b20a82-7bfd-50c4-ae49-dba6e036cf4d	بئر زمزم	Zamzam	poi	21.422925	39.826519	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.940801+00
c70db693-afaf-571c-abb0-6c852aa2eb26	بئر زمزم - سفلي	Zamzam B1	poi	21.422925	39.826519	-1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.942137+00
b042d8d2-019d-587e-adab-1657a9f40ea1	ممر زمزم	Zamzam Corridor	poi	21.42301	39.82658	-1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.943664+00
63a68218-2563-5e60-880c-b33323771d54	الصفا	Safa	poi	21.424408	39.826537	0	all	mosque	#1B5E3B	t	\N	2026-04-26 00:21:29.944851+00
d99d42fe-f495-5690-8c9d-97358468da99	المروة	Marwa	poi	21.4261	39.826519	0	all	mosque	#1B5E3B	t	\N	2026-04-26 00:21:29.94596+00
c2d3761f-79ca-527d-8d8b-0df54c3211d8	وسط المسعى	Masa'a Middle	poi	21.425254	39.826528	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.947075+00
bd90c44c-1cfe-54f2-8c55-c34d47fc2e0f	مدخل المسعى الجنوبي	Masa'a S Entry	poi	21.4244	39.8275	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.948379+00
1e17e6f1-442b-5c53-b517-a6a7c7884928	الصفا - الأول	Safa F1	poi	21.4248	39.8278	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.94945+00
8c0cad49-94e7-5f37-bc1e-6bd6ce3fa09b	المروة - الأول	Marwa F1	poi	21.4259	39.8262	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.950452+00
0e54bf46-6279-57cf-bec4-ecce0d8b8042	منتصف المسعى - أول	Masa'a Mid F1	poi	21.42535	39.827	1	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.951536+00
1a0a9f25-042c-5292-8642-a80a5c649156	الصفا - الثاني	Safa F2	poi	21.4248	39.8278	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.95244+00
09e71995-a43c-525e-970e-727d1960e014	المروة - الثاني	Marwa F2	poi	21.4259	39.8262	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.953726+00
3d06a9da-e253-5ad5-9513-ddcab0608988	منتصف المسعى - ثاني	Masa'a Mid F2	poi	21.42535	39.827	2	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.954921+00
b405d7ca-f1ca-5572-b199-a84f0042e655	باب الملك عبدالعزيز	King Abdulaziz Gate	gate	21.420118	39.823973	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.956009+00
0d610284-38c4-5a46-b4a9-4e0333995fb2	باب الملك فهد	King Fahd Gate	gate	21.422928	39.822591	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.957409+00
6dcb8d3a-ef58-56e6-bc70-8b4bee10c3d8	باب العمرة	Bab Al-Umra	gate	21.421501	39.824358	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.95863+00
d30f8d6b-d612-5512-97d3-a1059896811d	باب الفتح	Bab Al-Fath	gate	21.4232	39.825017	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.959818+00
7a7e41f5-aba3-5711-ad47-233da6c9fe58	باب الصفا	Bab Al-Safa	gate	21.4238	39.8262	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.96099+00
e8d656ee-6f93-51cf-be91-6d47b4b4d224	باب السلام	Bab Al-Salam	gate	21.423199	39.825017	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.962141+00
18635db8-7a91-5e93-90d0-281d2f203cbe	باب علي	Bab Ali	gate	21.424242	39.826547	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.963271+00
7a896093-4bcc-5d0c-9ed2-23e1371e174c	باب أجياد	Bab Ajyad	gate	21.420235	39.82658	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.964246+00
301d45f4-9a1e-5dee-8667-f8268abf7893	باب إبراهيم	Bab Ibrahim	gate	21.424369	39.824074	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.965153+00
6150265d-be38-5e18-ab8c-0439719a5a03	باب الوداع	Bab Al-Wadaa	gate	21.420566	39.82577	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.96622+00
e56e4560-b2ab-5d23-b653-fcfacb934eeb	باب المروة	Bab Al-Marwa	gate	21.4263	39.8264	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.967139+00
72f6c10c-1475-52b3-950e-762745e7bf11	باب القدس (35)	Bab Al-Quds	gate	21.4238	39.8245	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.968066+00
0c6a7a8e-348f-5f45-9d92-64e82a9a454f	باب المدينة (56)	Bab Al-Madina	gate	21.4245	39.8255	0	all	gate	#D4AF37	t	\N	2026-04-26 00:21:29.969026+00
7d99b2e0-1b4e-5dff-8fe1-6d1e4871e7cd	عيادة الطوارئ الرئيسية	Main Emergency	poi	21.424	39.829	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.969923+00
5d86bd27-30d2-5587-acf2-08da5c6ab088	إسعاف الشمال	North Medical	poi	21.4258	39.8265	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.970831+00
89ebfb5b-48bf-58eb-aa6f-762813014dc3	دورات مياه شمال	Restroom North	poi	21.4246	39.826	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.971632+00
5a4e1651-1db8-52ec-9c03-ff9bd6ad106a	دورات مياه جنوب	Restroom South	poi	21.421	39.825	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.972554+00
aee8af5f-ee9e-5609-931e-5868c4eabe12	دورات مياه شرق	Restroom East	poi	21.4228	39.828	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.973546+00
6d924fb8-c086-5d0b-8cba-46dda708f99d	مكتب الإرشاد	Information Desk	poi	21.4218	39.827	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.974284+00
f9aa7149-7cf0-5e9b-a212-d74653b252bc	سطح الحرم - المركز	Roof Center	poi	21.4226	39.8262	3	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.975186+00
0751c000-ae42-5986-b3f9-330d55fb0eaf	سطح - شمال	Roof North	poi	21.4232	39.8265	3	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.976+00
2e6e1df0-e2a6-5552-b020-4574f39555bd	سطح - جنوب	Roof South	poi	21.422	39.8262	3	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.976747+00
618bad6d-d18b-56a5-853a-77328384db2b	سطح - شرق	Roof East	poi	21.4228	39.827	3	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.977788+00
07700afa-00df-5451-97d0-3e4b5fe9e5ce	سطح - غرب	Roof West	poi	21.4226	39.8254	3	all	place	#1B5E3B	t	\N	2026-04-26 00:21:29.978926+00
9cd64704-4431-5374-92df-da2ae26df2a0	دورة مياه رجال - غرب	WC Men Ground W	wc	21.4222	39.8254	0	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.980158+00
1e540e26-469a-5565-9607-ff6f1caa7f33	دورة مياه رجال - غرب 2	WC Men Ground W2	wc	21.422	39.8256	0	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.981688+00
cb4fae77-9f2a-5934-a12b-3311bee3b04b	دورة مياه رجال - جنوب غرب	WC Men Ground SW	wc	21.4198	39.8258	0	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.983079+00
6f77a803-fa60-54f2-8845-44826b36e74e	دورة مياه رجال - جنوب	WC Men South	wc	21.42	39.8265	0	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.984296+00
dd40d2fe-d660-50bd-b04d-8130ba5c39c3	دورة مياه رجال - شمال	WC Men North	wc	21.424	39.8268	0	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.985383+00
bfd19d96-2872-5584-ba1b-73901be41554	دورة مياه رجال - شرق	WC Men East	wc	21.423	39.828	0	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.9867+00
89e95be0-7037-5da3-bb33-6a4910f3b16d	دورة مياه نساء - غرب	WC Women Ground W	wc	21.4223	39.8253	0	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.987763+00
fa0ffea0-fed3-5d29-8a97-9ff536717493	دورة مياه نساء - جنوب غرب	WC Women Ground SW	wc	21.4199	39.8257	0	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.988767+00
a40c8cd5-d558-5781-b564-36eade445843	دورة مياه نساء - جنوب	WC Women South	wc	21.4201	39.8264	0	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.989685+00
c007dc42-a883-5a2f-b312-0a6d8adff737	دورة مياه نساء - شمال	WC Women North	wc	21.4241	39.8267	0	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.990651+00
96da5f7c-9d53-565d-a006-205d9731eadd	دورة مياه نساء - شرق	WC Women East	wc	21.4231	39.8279	0	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.991854+00
c4c0bec4-3808-5e04-aebf-6a5090f2c4a7	دورة مياه رجال - أول	WC Men F1	wc	21.4225	39.8255	1	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.993061+00
61881e73-9f3a-59c7-8069-cc7a7c5d5aaa	دورة مياه نساء - أول	WC Women F1	wc	21.4226	39.8254	1	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.994241+00
fb546d2b-b77b-5be2-b0e9-0562a9ea52b1	دورة مياه رجال - ثاني	WC Men F2	wc	21.4225	39.8255	2	male	wc	#3B82F6	t	\N	2026-04-26 00:21:29.995391+00
ca119263-3a02-5a6e-ad63-a0fe702acaca	دورة مياه نساء - ثاني	WC Women F2	wc	21.4226	39.8254	2	female	wc	#3B82F6	t	\N	2026-04-26 00:21:29.996646+00
035d7543-be91-5f36-a8c6-daa05948dc44	مصعد غربي - أرضي	Elevator W G	navigation	21.4218	39.825	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:29.997797+00
2c4e184c-d75f-5546-aae3-522821014c73	مصعد غربي - أول	Elevator W F1	navigation	21.4218	39.825	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:29.999134+00
b701003d-1f3f-592e-9541-c32bdc5eaa5a	مصعد غربي - ثاني	Elevator W F2	navigation	21.4218	39.825	2	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.0002+00
1350b85e-15aa-56e9-b8ce-55d8cee50a95	مصعد شمالي - أرضي	Elevator N G	navigation	21.423	39.826	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.001271+00
a007fd39-32b9-5308-b318-4adb29d0f3b1	مصعد شمالي - أول	Elevator N F1	navigation	21.423	39.826	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.002222+00
f85dd612-210c-5cb5-8f8e-9cd6b1e773e0	مصعد شمالي - ثاني	Elevator N F2	navigation	21.423	39.826	2	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.003217+00
3e07eeda-75bc-581d-834b-b2ae3084bde5	دورات الوضوء الشمالية	Wudu North	poi	21.425	39.8255	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.004129+00
88539ac2-5b63-5719-ab36-ee9a967d45e4	دورات الوضوء الجنوبية	Wudu South	poi	21.4205	39.826	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.005118+00
b6459b99-f6ca-511e-bd4c-c18203e66cd2	الممر الشمالي	Inner N	poi	21.4232	39.8261	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.006175+00
4ace766c-53fb-5048-a2af-0f96d1068c22	الممر الجنوبي	Inner S	poi	21.4218	39.8261	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.007145+00
cb3e2a96-bcbc-5e44-9bbe-b7c6595b6319	الممر الشرقي	Inner E	poi	21.4228	39.8269	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.008443+00
5179ebfb-9d87-5275-ae6d-07fa077b7d9f	الممر الغربي	Inner W	poi	21.4222	39.8252	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.009564+00
24b02ed0-feea-52ed-8519-14d32e41a73e	الساحة الجنوبية الغربية	SW Plaza	poi	21.4213	39.8248	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.010739+00
73515392-4d86-55c5-be45-657df8611f96	الساحة الشرقية	East Plaza	poi	21.4225	39.8278	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.011768+00
603ed845-ea0f-5f88-ad5d-0f95282f80a8	الساحة الشمالية	North Plaza	poi	21.4242	39.8265	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.012812+00
bc2e9601-a38a-5738-9cf7-9f3b852e7df7	شارع أجياد	Ajyad Street	poi	21.4198	39.8275	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.013854+00
e63127d7-4a52-52b0-8420-52e20efe204b	موقف حافلات العمرة	Umra Bus Station	poi	21.4185	39.825	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.014897+00
eb2ff09f-74a6-5153-b104-b45d1353dad0	فندق مكة هيلتون	Makkah Hilton	poi	21.4195	39.822	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.01577+00
84eb7859-603f-5b98-ac54-579d321ca0d1	ساحة الكعبة الخارجية	Outer Kaaba Plaza	poi	21.421	39.823	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.016575+00
c34edc76-93a4-54fb-9421-9bb003f88628	جهة الحفائر	Hafiroun Area	poi	21.4185	39.824	0	all	place	#1B5E3B	t	\N	2026-04-26 00:21:30.017431+00
6d9ef4d1-9a60-5dd6-820d-b3b3f4a76d57	سلم مسعى جنوب أ/1	Esc Masa'a S 0→1	navigation	21.42435	39.8274	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.018214+00
9295a8a2-7331-5797-a571-af994c07c8b1	سلم مسعى جنوب 1/أ	Esc Masa'a S 1→0	navigation	21.42435	39.8274	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.019005+00
5b6007ae-1a37-514a-877d-80791758e90f	سلم مسعى جنوب 1/2	Esc Masa'a S 1→2	navigation	21.42438	39.82742	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.019744+00
336dd1a3-72c7-58f1-b9ec-a8b07cd94619	سلم مسعى جنوب 2/1	Esc Masa'a S 2→1	navigation	21.42438	39.82742	2	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.02045+00
730fb0c6-90e0-5d23-ac04-682a8362c2d2	سلم مسعى شمال أ/1	Esc Masa'a N 0→1	navigation	21.4258	39.8263	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.021139+00
ba9e5e69-f725-51c2-a464-3db82b171ba2	سلم مسعى شمال 1/أ	Esc Masa'a N 1→0	navigation	21.4258	39.8263	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.021973+00
ac576775-397a-56b6-8cc3-f6d065bfdca0	سلم مسعى شمال 1/2	Esc Masa'a N 1→2	navigation	21.42582	39.82632	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.023913+00
a9a7d5d7-cf9d-5acc-b153-aa87260c70d3	سلم مسعى شمال 2/1	Esc Masa'a N 2→1	navigation	21.42582	39.82632	2	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.024661+00
0fe1e4b2-e421-51a6-aae8-92a08f6cb67d	سلم مطاف ش.ش أ/1	Esc Mataf NE 0→1	navigation	21.42285	39.82655	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.025569+00
766667ca-d28d-5665-9abf-a79934e0cf7a	سلم مطاف ش.ش 1/أ	Esc Mataf NE 1→0	navigation	21.42285	39.82655	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.026706+00
5cf3e556-2cc8-5151-9068-983c3e942ab7	سلم مطاف ش.ش 1/2	Esc Mataf NE 1→2	navigation	21.42287	39.82657	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.028055+00
8c3f67dd-908b-5b12-b488-9f889365900c	سلم مطاف ش.ش 2/1	Esc Mataf NE 2→1	navigation	21.42287	39.82657	2	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.02915+00
2a4ce70f-04ff-5d35-9988-52969985fbf4	سلم مطاف ج.غ أ/1	Esc Mataf SW 0→1	navigation	21.4222	39.82578	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.030267+00
a674fced-539d-5f4b-a90d-75c4e695818d	سلم مطاف ج.غ 1/أ	Esc Mataf SW 1→0	navigation	21.4222	39.82578	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.031297+00
e8bfc957-abc3-57ce-a688-ce2b14704207	مصعد شمالي - أرضي	Elevator N F0	navigation	21.4236	39.8261	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.03226+00
df0c75e2-4ef7-591d-a3cd-8059d27fd990	مصعد شمالي - سطح	Elevator N F3	navigation	21.4236	39.8261	3	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.04179+00
f1558186-9990-565f-9f0b-d0d559951c04	مصعد جنوبي - أرضي	Elevator S F0	navigation	21.4214	39.8262	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.042829+00
47734b36-4a3d-56ab-a691-79974f529e9e	مصعد جنوبي - أول	Elevator S F1	navigation	21.4214	39.8262	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.043643+00
46665704-a8d8-550d-8d1f-b6d361e81497	مصعد جنوبي - ثاني	Elevator S F2	navigation	21.4214	39.8262	2	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.044309+00
566a036f-158c-5398-8c9b-78da43888765	مصعد شرقي - أرضي	Elevator E F0	navigation	21.4225	39.828	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.045101+00
f826654e-36ff-53b6-a346-e0e2d831d4a0	مصعد شرقي - أول	Elevator E F1	navigation	21.4225	39.828	1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.045942+00
4765d5f7-b1b5-5731-9a63-85a454ae221b	درج زمزم - أرضي	Zamzam Stair G	navigation	21.42305	39.82655	0	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.046916+00
7859b3e6-c7c9-52e7-a4cd-08553ce4798e	درج زمزم - سفلي	Zamzam Stair B1	navigation	21.42305	39.82655	-1	all	stairs	#6B7280	t	\N	2026-04-26 00:21:30.047702+00
\.


--
-- Data for Name: ritual_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.ritual_sessions (id, user_id, type, status, laps_done, total_laps, started_at, completed_at, notes) FROM stdin;
dd8a90d0-9f34-49d2-8133-4f0e8227bffb	a1000000-0000-0000-0000-000000000001	tawaf	active	3	7	2026-04-23 01:48:02.73162+00	\N	\N
9714a015-cf12-40b6-8738-10b952837168	a1000000-0000-0000-0000-000000000003	tawaf	completed	7	7	2026-04-23 00:13:02.73162+00	\N	\N
3c77c9d2-3452-4e99-b0e5-14e14e7c8fe2	a1000000-0000-0000-0000-000000000005	sai	active	4	7	2026-04-23 01:33:02.73162+00	\N	\N
\.


--
-- Data for Name: routing_edges; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.routing_edges (id, from_node, to_node, distance, is_bidirectional, is_blocked, blocked_reason) FROM stdin;
\.


--
-- Data for Name: routing_nodes; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.routing_nodes (id, lat, lng, floor, node_type, gender, is_blocked) FROM stdin;
\.


--
-- Data for Name: security_alerts; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.security_alerts (id, issued_by, type, title_ar, title_en, message_ar, message_en, target, target_id, lat, lng, radius_m, valid_until, created_at, is_active) FROM stdin;
ac4c7163-f131-4db2-a722-7b8cc04d65e0	c1000000-0000-0000-0000-000000000002	crowd_warning	تحذير ازدحام — المطاف	Crowd Warning — Tawaf Area	يُرجى توجيه الحجاج لتخفيف الازدحام في منطقة المطاف. استخدموا الطوابق العليا.	Please guide pilgrims to reduce crowding in the Tawaf area. Use upper floors.	all	\N	21.42251	39.82616	200	2026-04-23 04:13:02.740943+00	2026-04-23 02:13:02.740943+00	t
\.


--
-- Data for Name: staff; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.staff (id, user_id, department, badge_number, full_name, rank, region, is_on_duty, shift_start, shift_end, created_at, is_active) FROM stdin;
c1000000-0000-0000-0000-000000000001	b1000000-0000-0000-0000-000000000001	admin	ADM-001	خالد الغامدي	المشرف العام	الحرم كاملاً	f	06:00:00	18:00:00	2026-04-23 02:13:02.606629+00	t
c1000000-0000-0000-0000-000000000002	b1000000-0000-0000-0000-000000000002	security	SEC-001	سلطان العتيبي	ضابط أمن أول	الباب السعودي	f	00:00:00	12:00:00	2026-04-23 02:13:02.606629+00	t
c1000000-0000-0000-0000-000000000003	b1000000-0000-0000-0000-000000000003	security	SEC-002	نايف الدوسري	ضابط أمن	المسعى	f	12:00:00	00:00:00	2026-04-23 02:13:02.606629+00	t
c1000000-0000-0000-0000-000000000004	b1000000-0000-0000-0000-000000000004	emergency	EMG-001	د. هاني إسماعيل	طبيب طوارئ	صحن الحرم	f	08:00:00	20:00:00	2026-04-23 02:13:02.606629+00	t
c1000000-0000-0000-0000-000000000005	b1000000-0000-0000-0000-000000000005	maintenance	MNT-001	عبدالرحمن الحربي	فني صيانة	الطابق الأول	f	07:00:00	15:00:00	2026-04-23 02:13:02.606629+00	t
c1000000-0000-0000-0000-000000000006	b1000000-0000-0000-0000-000000000006	guidance	GUD-001	أم كلثوم الشمري	مرشدة حجاج - نساء	مصلى النساء	f	09:00:00	21:00:00	2026-04-23 02:13:02.606629+00	t
\.


--
-- Data for Name: staff_permissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.staff_permissions (id, staff_id, permission, granted_at) FROM stdin;
37f88e9a-9606-487a-8e51-6215560a65dc	c1000000-0000-0000-0000-000000000001	full_control	2026-04-23 02:13:02.623526+00
244eafe1-0df4-40c9-bf78-8c4988c9c4e8	c1000000-0000-0000-0000-000000000002	view_locations	2026-04-23 02:13:02.623526+00
a3c37cf6-838e-4b39-8198-8f03fee6e26d	c1000000-0000-0000-0000-000000000002	send_alerts	2026-04-23 02:13:02.623526+00
76ebf5db-7293-4468-b54c-32cbe2e7e58a	c1000000-0000-0000-0000-000000000002	block_routes	2026-04-23 02:13:02.623526+00
82815a42-dcf0-4d38-a1b6-a8b7ca5a368e	c1000000-0000-0000-0000-000000000002	view_reports	2026-04-23 02:13:02.623526+00
506ef1e2-ef70-4806-a9d0-1d90847092b6	c1000000-0000-0000-0000-000000000003	view_locations	2026-04-23 02:13:02.623526+00
017f3749-0807-4048-8335-26db76efd96d	c1000000-0000-0000-0000-000000000003	send_alerts	2026-04-23 02:13:02.623526+00
81b77080-316a-44b5-8873-40974deb98c0	c1000000-0000-0000-0000-000000000003	block_routes	2026-04-23 02:13:02.623526+00
4e027685-e36f-4bdc-90c6-f3f67b52bed5	c1000000-0000-0000-0000-000000000004	view_locations	2026-04-23 02:13:02.623526+00
c056b59f-18e7-4910-8ab5-cb6064b54bbe	c1000000-0000-0000-0000-000000000004	handle_emergency	2026-04-23 02:13:02.623526+00
e670bcfd-e831-44f0-9d5a-170360e88c3a	c1000000-0000-0000-0000-000000000004	view_reports	2026-04-23 02:13:02.623526+00
1dc85b19-abfd-4bb5-9fd2-6f0b368739d6	c1000000-0000-0000-0000-000000000005	block_routes	2026-04-23 02:13:02.623526+00
6b5ea8fc-7fb0-4247-86cd-8d42b7a16292	c1000000-0000-0000-0000-000000000005	draw_zones	2026-04-23 02:13:02.623526+00
7f15c607-1bf4-41a5-8119-e846a1149d87	c1000000-0000-0000-0000-000000000006	view_locations	2026-04-23 02:13:02.623526+00
13cd76a9-0f1b-4753-95d5-0dc0882eef84	c1000000-0000-0000-0000-000000000006	manage_pois	2026-04-23 02:13:02.623526+00
\.


--
-- Data for Name: user_locations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.user_locations (id, user_id, lat, lng, altitude, floor, heading, accuracy, recorded_at) FROM stdin;
bbb69b15-28a7-4ad3-a27a-862fd02536ea	a1000000-0000-0000-0000-000000000001	21.4228	39.8258	277.5	0	45	\N	2026-04-23 02:13:02.718637+00
b0b8a1da-a000-4636-8072-03b3db821348	a1000000-0000-0000-0000-000000000002	21.4215	39.8249	281	1	90	\N	2026-04-23 02:13:02.718637+00
a04de1e2-0f13-4dd9-8063-64cce3a39d22	a1000000-0000-0000-0000-000000000003	21.4231	39.8252	277.5	0	180	\N	2026-04-23 02:13:02.718637+00
e947bddb-4864-4bc6-a860-1b2305cca05c	a1000000-0000-0000-0000-000000000005	21.422	39.8261	277.5	0	270	\N	2026-04-23 02:13:02.718637+00
895a6a6c-4f17-4392-8db9-8bbae06e5087	b1000000-0000-0000-0000-000000000002	21.4219	39.8231	277.5	0	0	\N	2026-04-23 02:13:02.718637+00
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, phone, name, nationality, language, user_type, permit_number, gender, hotel_lat, hotel_lng, hotel_name, avatar_url, push_token, created_at, updated_at) FROM stdin;
a1000000-0000-0000-0000-000000000003	+9647801234567	محمد حسين الموسوي	IQ	ar	hajj	HJ-2024-002	male	21.42	39.824	فندق الشيراتون	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-23 02:13:02.579034+00
a1000000-0000-0000-0000-000000000004	+201001234567	عمر عبدالله الفاروق	EG	ar	umrah	\N	male	21.419	39.823	فندق قصر مكة	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-23 02:13:02.579034+00
a1000000-0000-0000-0000-000000000005	+923001234567	Asif Rahman Khan	PK	en	hajj	HJ-2024-003	male	21.421	39.825	Dar Al Eiman Hotel	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-23 02:13:02.579034+00
a1000000-0000-0000-0000-000000000006	+62811234567	Siti Nurhaliza	ID	en	umrah	\N	female	21.4175	39.822	Hilton Makkah	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-23 02:13:02.579034+00
a1000000-0000-0000-0000-000000000007	+905301234567	Mehmet Yilmaz	TR	en	hajj	HJ-2024-004	male	21.4215	39.826	Swissotel Makkah	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-23 02:13:02.579034+00
a1000000-0000-0000-0000-000000000008	+966503456789	نورة سعد القحطاني	SA	ar	visitor	\N	female	21.4185	39.8235	\N	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-23 02:13:02.579034+00
b1000000-0000-0000-0000-000000000001	+966511000001	المشرف العام خالد الغامدي	SA	ar	visitor	\N	male	\N	\N	\N	\N	\N	2026-04-23 02:13:02.604682+00	2026-04-23 02:13:02.604682+00
b1000000-0000-0000-0000-000000000002	+966511000002	مسؤول الأمن سلطان العتيبي	SA	ar	visitor	\N	male	\N	\N	\N	\N	\N	2026-04-23 02:13:02.604682+00	2026-04-23 02:13:02.604682+00
b1000000-0000-0000-0000-000000000003	+966511000003	مسؤول الأمن نايف الدوسري	SA	ar	visitor	\N	male	\N	\N	\N	\N	\N	2026-04-23 02:13:02.604682+00	2026-04-23 02:13:02.604682+00
b1000000-0000-0000-0000-000000000004	+966511000004	د. هاني إسماعيل (إسعاف)	SA	ar	visitor	\N	male	\N	\N	\N	\N	\N	2026-04-23 02:13:02.604682+00	2026-04-23 02:13:02.604682+00
b1000000-0000-0000-0000-000000000005	+966511000005	فني الصيانة عبدالرحمن الحربي	SA	ar	visitor	\N	male	\N	\N	\N	\N	\N	2026-04-23 02:13:02.604682+00	2026-04-23 02:13:02.604682+00
b1000000-0000-0000-0000-000000000006	+966511000006	المرشدة أم كلثوم الشمري	SA	ar	visitor	\N	female	\N	\N	\N	\N	\N	2026-04-23 02:13:02.604682+00	2026-04-23 02:13:02.604682+00
8cf23969-f4f5-423f-a560-5ba672b25b09	+96650234578	فاطمه	SA	ar	umrah	Om_2026_100	female	\N	\N	\N	\N	\N	2026-04-23 21:12:47.79697+00	2026-04-23 21:32:35.63067+00
a1000000-0000-0000-0000-000000000002	+966502345678	فاطمة علي الزهراني	SA	ar	visitor	\N	female	21.418	39.821	فندق هيلتون مكة	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-24 01:11:20.573066+00
a1000000-0000-0000-0000-000000000001	+966501234567	أحمد محمد العمري	SA	ar	umrah	HJ-2024-001	male	21.4225	39.8262	فندق برج الساعة	\N	\N	2026-04-23 02:13:02.579034+00	2026-04-28 07:31:44.49082+00
\.


--
-- Name: crowd_status_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.crowd_status_id_seq', 345, true);


--
-- Name: admin_reports admin_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admin_reports
    ADD CONSTRAINT admin_reports_pkey PRIMARY KEY (id);


--
-- Name: admin_zones admin_zones_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admin_zones
    ADD CONSTRAINT admin_zones_pkey PRIMARY KEY (id);


--
-- Name: azkar azkar_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.azkar
    ADD CONSTRAINT azkar_pkey PRIMARY KEY (id);


--
-- Name: crowd_status crowd_status_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.crowd_status
    ADD CONSTRAINT crowd_status_pkey PRIMARY KEY (id);


--
-- Name: crowd_status crowd_status_zone_unique; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.crowd_status
    ADD CONSTRAINT crowd_status_zone_unique UNIQUE (zone);


--
-- Name: emergency_requests emergency_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergency_requests
    ADD CONSTRAINT emergency_requests_pkey PRIMARY KEY (id);


--
-- Name: group_members group_members_group_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_group_id_user_id_key UNIQUE (group_id, user_id);


--
-- Name: group_members group_members_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_pkey PRIMARY KEY (id);


--
-- Name: group_messages group_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_messages
    ADD CONSTRAINT group_messages_pkey PRIMARY KEY (id);


--
-- Name: groups groups_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_code_key UNIQUE (code);


--
-- Name: groups groups_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_pkey PRIMARY KEY (id);


--
-- Name: maintenance_reports maintenance_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.maintenance_reports
    ADD CONSTRAINT maintenance_reports_pkey PRIMARY KEY (id);


--
-- Name: pois pois_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pois
    ADD CONSTRAINT pois_pkey PRIMARY KEY (id);


--
-- Name: ritual_sessions ritual_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ritual_sessions
    ADD CONSTRAINT ritual_sessions_pkey PRIMARY KEY (id);


--
-- Name: routing_edges routing_edges_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.routing_edges
    ADD CONSTRAINT routing_edges_pkey PRIMARY KEY (id);


--
-- Name: routing_nodes routing_nodes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.routing_nodes
    ADD CONSTRAINT routing_nodes_pkey PRIMARY KEY (id);


--
-- Name: security_alerts security_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.security_alerts
    ADD CONSTRAINT security_alerts_pkey PRIMARY KEY (id);


--
-- Name: staff staff_badge_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_badge_number_key UNIQUE (badge_number);


--
-- Name: staff_permissions staff_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff_permissions
    ADD CONSTRAINT staff_permissions_pkey PRIMARY KEY (id);


--
-- Name: staff_permissions staff_permissions_staff_id_permission_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff_permissions
    ADD CONSTRAINT staff_permissions_staff_id_permission_key UNIQUE (staff_id, permission);


--
-- Name: staff staff_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_pkey PRIMARY KEY (id);


--
-- Name: user_locations user_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_locations
    ADD CONSTRAINT user_locations_pkey PRIMARY KEY (id);


--
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_phone_key UNIQUE (phone);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_group_members_group; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_group_members_group ON public.group_members USING btree (group_id, is_active);


--
-- Name: idx_group_messages_group; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_group_messages_group ON public.group_messages USING btree (group_id, sent_at DESC);


--
-- Name: idx_pois_category; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_pois_category ON public.pois USING btree (category, is_active);


--
-- Name: idx_routing_nodes_floor; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_routing_nodes_floor ON public.routing_nodes USING btree (floor, is_blocked);


--
-- Name: idx_user_locations_user; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_user_locations_user ON public.user_locations USING btree (user_id, recorded_at DESC);


--
-- Name: users trg_users_updated_at; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


--
-- Name: admin_reports admin_reports_generated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admin_reports
    ADD CONSTRAINT admin_reports_generated_by_fkey FOREIGN KEY (generated_by) REFERENCES public.staff(id);


--
-- Name: admin_zones admin_zones_drawn_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.admin_zones
    ADD CONSTRAINT admin_zones_drawn_by_fkey FOREIGN KEY (drawn_by) REFERENCES public.staff(id);


--
-- Name: emergency_requests emergency_requests_assigned_staff_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergency_requests
    ADD CONSTRAINT emergency_requests_assigned_staff_fkey FOREIGN KEY (assigned_staff) REFERENCES public.staff(id);


--
-- Name: emergency_requests emergency_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.emergency_requests
    ADD CONSTRAINT emergency_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: group_members group_members_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;


--
-- Name: group_members group_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: group_messages group_messages_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_messages
    ADD CONSTRAINT group_messages_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;


--
-- Name: group_messages group_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.group_messages
    ADD CONSTRAINT group_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id);


--
-- Name: groups groups_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: maintenance_reports maintenance_reports_handled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.maintenance_reports
    ADD CONSTRAINT maintenance_reports_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.staff(id);


--
-- Name: maintenance_reports maintenance_reports_reported_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.maintenance_reports
    ADD CONSTRAINT maintenance_reports_reported_by_fkey FOREIGN KEY (reported_by) REFERENCES public.users(id);


--
-- Name: pois pois_added_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.pois
    ADD CONSTRAINT pois_added_by_fkey FOREIGN KEY (added_by) REFERENCES public.users(id);


--
-- Name: ritual_sessions ritual_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ritual_sessions
    ADD CONSTRAINT ritual_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: routing_edges routing_edges_from_node_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.routing_edges
    ADD CONSTRAINT routing_edges_from_node_fkey FOREIGN KEY (from_node) REFERENCES public.routing_nodes(id);


--
-- Name: routing_edges routing_edges_to_node_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.routing_edges
    ADD CONSTRAINT routing_edges_to_node_fkey FOREIGN KEY (to_node) REFERENCES public.routing_nodes(id);


--
-- Name: security_alerts security_alerts_issued_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.security_alerts
    ADD CONSTRAINT security_alerts_issued_by_fkey FOREIGN KEY (issued_by) REFERENCES public.staff(id);


--
-- Name: staff_permissions staff_permissions_staff_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff_permissions
    ADD CONSTRAINT staff_permissions_staff_id_fkey FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE CASCADE;


--
-- Name: staff staff_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.staff
    ADD CONSTRAINT staff_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_locations user_locations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_locations
    ADD CONSTRAINT user_locations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict xF2u5w7akiYdeFmHYiMgXeDc8T1L2GiBYd5ZkOTKM9cE0Dmh4wnqhMyG18RfXZL

