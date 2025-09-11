--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9 (84ade85)
-- Dumped by pg_dump version 16.9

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
-- Name: _system; Type: SCHEMA; Schema: -; Owner: neondb_owner
--

CREATE SCHEMA _system;


ALTER SCHEMA _system OWNER TO neondb_owner;

--
-- Name: ai_length; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.ai_length AS ENUM (
    'short',
    'medium'
);


ALTER TYPE public.ai_length OWNER TO neondb_owner;

--
-- Name: ai_tone; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.ai_tone AS ENUM (
    'friendly',
    'professional'
);


ALTER TYPE public.ai_tone OWNER TO neondb_owner;

--
-- Name: cadence_unit; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.cadence_unit AS ENUM (
    'days',
    'weeks',
    'months'
);


ALTER TYPE public.cadence_unit OWNER TO neondb_owner;

--
-- Name: delivery_channel; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.delivery_channel AS ENUM (
    'email',
    'sms'
);


ALTER TYPE public.delivery_channel OWNER TO neondb_owner;

--
-- Name: delivery_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.delivery_status AS ENUM (
    'success',
    'failed'
);


ALTER TYPE public.delivery_status OWNER TO neondb_owner;

--
-- Name: occurrence_state; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.occurrence_state AS ENUM (
    'pending',
    'queued',
    'sent',
    'failed',
    'skipped'
);


ALTER TYPE public.occurrence_state OWNER TO neondb_owner;

--
-- Name: reminder_status; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.reminder_status AS ENUM (
    'active',
    'paused',
    'archived'
);


ALTER TYPE public.reminder_status OWNER TO neondb_owner;

--
-- Name: schedule_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.schedule_type AS ENUM (
    'specific',
    'cadence'
);


ALTER TYPE public.schedule_type OWNER TO neondb_owner;

--
-- Name: template_type; Type: TYPE; Schema: public; Owner: neondb_owner
--

CREATE TYPE public.template_type AS ENUM (
    'fast',
    'advanced'
);


ALTER TYPE public.template_type OWNER TO neondb_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: replit_database_migrations_v1; Type: TABLE; Schema: _system; Owner: neondb_owner
--

CREATE TABLE _system.replit_database_migrations_v1 (
    id bigint NOT NULL,
    build_id text NOT NULL,
    deployment_id text NOT NULL,
    statement_count bigint NOT NULL,
    applied_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE _system.replit_database_migrations_v1 OWNER TO neondb_owner;

--
-- Name: replit_database_migrations_v1_id_seq; Type: SEQUENCE; Schema: _system; Owner: neondb_owner
--

CREATE SEQUENCE _system.replit_database_migrations_v1_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE _system.replit_database_migrations_v1_id_seq OWNER TO neondb_owner;

--
-- Name: replit_database_migrations_v1_id_seq; Type: SEQUENCE OWNED BY; Schema: _system; Owner: neondb_owner
--

ALTER SEQUENCE _system.replit_database_migrations_v1_id_seq OWNED BY _system.replit_database_migrations_v1.id;


--
-- Name: contacts; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.contacts (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    full_name text NOT NULL,
    email text,
    phone text,
    relationship_nature text,
    importance_reason text,
    likes text,
    demographics text,
    birthday date,
    tags text[] DEFAULT ARRAY[]::text[],
    notes_encrypted text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.contacts OWNER TO neondb_owner;

--
-- Name: deliveries; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.deliveries (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    occurrence_id character varying NOT NULL,
    channel public.delivery_channel NOT NULL,
    sent_at timestamp without time zone NOT NULL,
    status public.delivery_status NOT NULL,
    provider_message_id text,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.deliveries OWNER TO neondb_owner;

--
-- Name: interactions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.interactions (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    contact_id character varying NOT NULL,
    reminder_id character varying,
    type text NOT NULL,
    note text,
    at timestamp without time zone DEFAULT now(),
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.interactions OWNER TO neondb_owner;

--
-- Name: reminder_occurrences; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.reminder_occurrences (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    reminder_id character varying NOT NULL,
    due_at timestamp without time zone NOT NULL,
    state public.occurrence_state DEFAULT 'pending'::public.occurrence_state,
    last_error text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.reminder_occurrences OWNER TO neondb_owner;

--
-- Name: reminders; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.reminders (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    contact_id character varying NOT NULL,
    schedule_type public.schedule_type NOT NULL,
    specific_at timestamp without time zone,
    cadence_every_value integer,
    cadence_every_unit public.cadence_unit,
    cadence_total_repeats integer,
    reason_override text,
    notify_email boolean DEFAULT true,
    notify_sms boolean DEFAULT false,
    status public.reminder_status DEFAULT 'active'::public.reminder_status,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.reminders OWNER TO neondb_owner;

--
-- Name: sessions; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.sessions (
    sid character varying NOT NULL,
    sess jsonb NOT NULL,
    expire timestamp without time zone NOT NULL
);


ALTER TABLE public.sessions OWNER TO neondb_owner;

--
-- Name: templates; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.templates (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    name character varying(255) NOT NULL,
    template_type public.template_type NOT NULL,
    contact_pattern jsonb,
    categories text[] DEFAULT '{}'::text[],
    custom_notes text,
    notify_email boolean DEFAULT true,
    notify_sms boolean DEFAULT false,
    advanced_config jsonb,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.templates OWNER TO neondb_owner;

--
-- Name: users; Type: TABLE; Schema: public; Owner: neondb_owner
--

CREATE TABLE public.users (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    email character varying,
    first_name character varying,
    last_name character varying,
    profile_image_url character varying,
    timezone character varying DEFAULT 'America/Los_Angeles'::character varying,
    default_notify_email boolean DEFAULT true,
    default_notify_sms boolean DEFAULT false,
    default_reminder_hour integer DEFAULT 9,
    ai_tone public.ai_tone DEFAULT 'friendly'::public.ai_tone,
    ai_length public.ai_length DEFAULT 'short'::public.ai_length,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    sms_consent_given boolean DEFAULT false,
    sms_consent_date timestamp without time zone,
    sms_consent_ip_address character varying,
    phone_number character varying,
    has_completed_tour boolean DEFAULT false,
    tour_completed_at timestamp without time zone,
    last_seen_feature character varying,
    quiet_hours_start character varying DEFAULT '21:00'::character varying,
    quiet_hours_end character varying DEFAULT '07:00'::character varying
);


ALTER TABLE public.users OWNER TO neondb_owner;

--
-- Name: replit_database_migrations_v1 id; Type: DEFAULT; Schema: _system; Owner: neondb_owner
--

ALTER TABLE ONLY _system.replit_database_migrations_v1 ALTER COLUMN id SET DEFAULT nextval('_system.replit_database_migrations_v1_id_seq'::regclass);


--
-- Data for Name: replit_database_migrations_v1; Type: TABLE DATA; Schema: _system; Owner: neondb_owner
--

COPY _system.replit_database_migrations_v1 (id, build_id, deployment_id, statement_count, applied_at) FROM stdin;
1	a016ae43-4fde-459b-bd45-220878f4594d	58c46747-62ba-49af-8b24-f2e1be468f9d	1	2025-08-30 23:23:35.908059+00
2	b6837fb0-d78a-4bcb-8dcd-a5d2e9067546	58c46747-62ba-49af-8b24-f2e1be468f9d	8	2025-09-04 22:11:15.263724+00
3	2572dcbf-455a-4526-abc9-f4a30ce41c54	58c46747-62ba-49af-8b24-f2e1be468f9d	2	2025-09-11 19:38:45.854489+00
\.


--
-- Data for Name: contacts; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.contacts (id, user_id, full_name, email, phone, relationship_nature, importance_reason, likes, demographics, birthday, tags, notes_encrypted, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: deliveries; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.deliveries (id, occurrence_id, channel, sent_at, status, provider_message_id, created_at) FROM stdin;
\.


--
-- Data for Name: interactions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.interactions (id, user_id, contact_id, reminder_id, type, note, at, created_at) FROM stdin;
\.


--
-- Data for Name: reminder_occurrences; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.reminder_occurrences (id, reminder_id, due_at, state, last_error, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: reminders; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.reminders (id, user_id, contact_id, schedule_type, specific_at, cadence_every_value, cadence_every_unit, cadence_total_repeats, reason_override, notify_email, notify_sms, status, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.sessions (sid, sess, expire) FROM stdin;
yP_9225XRGt3xYA8oby-jjQbndtMmCKn	{"cookie": {"path": "/", "secure": true, "expires": "2025-09-06T20:57:14.515Z", "httpOnly": true, "originalMaxAge": 604800000}, "replit.com": {"code_verifier": "JkQfrmEEbRTY6pLJXpJ3hpFYJmyinJkzhSb6glMCAKU"}}	2025-09-06 20:57:15
dpSWS-9AvB4-cv4OZmA4qgmScTT-Kv6m	{"cookie": {"path": "/", "secure": true, "expires": "2025-09-06T20:57:50.670Z", "httpOnly": true, "originalMaxAge": 604800000}}	2025-09-06 20:57:52
p5HaLizWoO7il2Iyi8JvbM04Pl9tmm_i	{"cookie": {"path": "/", "secure": true, "expires": "2025-09-06T21:00:12.739Z", "httpOnly": true, "originalMaxAge": 604800000}, "passport": {"user": {"claims": {"aud": "d6404457-4c83-4eeb-8499-c08efa1395d4", "exp": 1756591212, "iat": 1756587612, "iss": "https://replit.com/oidc", "sub": "36326570", "email": "garrettdelph@gmail.com", "at_hash": "XpUkqy13-TGV7HUJKiGSjQ", "username": "garrettdelph", "auth_time": 1756587609, "last_name": "Delph", "first_name": "Garrett"}, "expires_at": 1756591212, "access_token": "X-IXB5ix3VJxPE2xFLZFc1B7JDKSkcUaAU7FYp7psco", "refresh_token": "LuKwg8eIbcg1nZ06LrxjDg7i-_Dj6NCiaTngQDfoo_F"}}}	2025-09-06 21:00:55
_qbAvMKphn_LcQk2Rn-KLx5DynwUOeKk	{"cookie": {"path": "/", "secure": true, "expires": "2025-09-06T22:01:44.840Z", "httpOnly": true, "originalMaxAge": 604800000}, "passport": {"user": {"claims": {"aud": "d6404457-4c83-4eeb-8499-c08efa1395d4", "exp": 1756594904, "iat": 1756591304, "iss": "https://replit.com/oidc", "sub": "47071867", "email": "garrett@clarityops.co", "at_hash": "UUFyXGnJqPl7ZUYprEFMog", "username": "garrett117", "auth_time": 1756591304, "last_name": null, "first_name": null}, "expires_at": 1756594904, "access_token": "se4miuxQPjNfGyqGKREBiH0WXsP7Zbad73pDDCe7YWf", "refresh_token": "MU45vFUQrtP8mMx2SoAcX9U8SCTFzKrSkCorbhoxa7c"}}}	2025-09-06 22:01:47
J_IEDbv60umUB9Bx6947_j_4r1A80P6b	{"cookie": {"path": "/", "secure": true, "expires": "2025-09-06T23:59:24.315Z", "httpOnly": true, "originalMaxAge": 604800000}, "replit.com": {"code_verifier": "-5kfWzra9FKcx2d_npMOFq2NKYax39NJej2nCJQNlp0"}}	2025-09-06 23:59:25
\.


--
-- Data for Name: templates; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.templates (id, user_id, name, template_type, contact_pattern, categories, custom_notes, notify_email, notify_sms, advanced_config, created_at, updated_at) FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: neondb_owner
--

COPY public.users (id, email, first_name, last_name, profile_image_url, timezone, default_notify_email, default_notify_sms, default_reminder_hour, ai_tone, ai_length, created_at, updated_at, sms_consent_given, sms_consent_date, sms_consent_ip_address, phone_number, has_completed_tour, tour_completed_at, last_seen_feature, quiet_hours_start, quiet_hours_end) FROM stdin;
41178105	software@clarityops.co	Garrett	Delph	\N	America/Los_Angeles	t	f	9	friendly	short	2025-08-30 20:57:35.413538	2025-08-30 20:57:35.95	t	2025-08-30 20:57:16.225	34.58.89.73	\N	f	\N	\N	21:00	07:00
36326570	garrettdelph@gmail.com	Garrett	Delph	\N	America/Los_Angeles	t	f	9	friendly	short	2025-08-30 21:00:12.663037	2025-08-30 21:00:53.789	t	2025-08-30 20:59:27.493	34.123.199.62	\N	f	\N	\N	21:00	07:00
47071867	garrett@clarityops.co	\N	\N	\N	America/Los_Angeles	t	f	9	friendly	short	2025-08-30 22:01:44.758619	2025-08-30 22:01:45.251	t	2025-08-30 22:01:00.574	35.224.194.49	\N	f	\N	\N	21:00	07:00
\.


--
-- Name: replit_database_migrations_v1_id_seq; Type: SEQUENCE SET; Schema: _system; Owner: neondb_owner
--

SELECT pg_catalog.setval('_system.replit_database_migrations_v1_id_seq', 3, true);


--
-- Name: replit_database_migrations_v1 replit_database_migrations_v1_pkey; Type: CONSTRAINT; Schema: _system; Owner: neondb_owner
--

ALTER TABLE ONLY _system.replit_database_migrations_v1
    ADD CONSTRAINT replit_database_migrations_v1_pkey PRIMARY KEY (id);


--
-- Name: contacts contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT contacts_pkey PRIMARY KEY (id);


--
-- Name: deliveries deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_pkey PRIMARY KEY (id);


--
-- Name: interactions interactions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.interactions
    ADD CONSTRAINT interactions_pkey PRIMARY KEY (id);


--
-- Name: reminder_occurrences reminder_occurrences_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reminder_occurrences
    ADD CONSTRAINT reminder_occurrences_pkey PRIMARY KEY (id);


--
-- Name: reminders reminders_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (sid);


--
-- Name: templates templates_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.templates
    ADD CONSTRAINT templates_pkey PRIMARY KEY (id);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: idx_replit_database_migrations_v1_build_id; Type: INDEX; Schema: _system; Owner: neondb_owner
--

CREATE UNIQUE INDEX idx_replit_database_migrations_v1_build_id ON _system.replit_database_migrations_v1 USING btree (build_id);


--
-- Name: IDX_session_expire; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX "IDX_session_expire" ON public.sessions USING btree (expire);


--
-- Name: contacts_full_name_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX contacts_full_name_idx ON public.contacts USING btree (full_name);


--
-- Name: contacts_tags_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX contacts_tags_idx ON public.contacts USING gin (tags);


--
-- Name: contacts_user_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX contacts_user_id_idx ON public.contacts USING btree (user_id);


--
-- Name: interactions_at_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX interactions_at_idx ON public.interactions USING btree (at);


--
-- Name: interactions_contact_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX interactions_contact_id_idx ON public.interactions USING btree (contact_id);


--
-- Name: interactions_user_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX interactions_user_id_idx ON public.interactions USING btree (user_id);


--
-- Name: occurrences_due_at_state_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX occurrences_due_at_state_idx ON public.reminder_occurrences USING btree (due_at, state);


--
-- Name: occurrences_reminder_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX occurrences_reminder_id_idx ON public.reminder_occurrences USING btree (reminder_id);


--
-- Name: reminders_contact_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX reminders_contact_id_idx ON public.reminders USING btree (contact_id);


--
-- Name: reminders_status_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX reminders_status_idx ON public.reminders USING btree (status);


--
-- Name: reminders_user_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX reminders_user_id_idx ON public.reminders USING btree (user_id);


--
-- Name: templates_name_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX templates_name_idx ON public.templates USING btree (name);


--
-- Name: templates_user_id_idx; Type: INDEX; Schema: public; Owner: neondb_owner
--

CREATE INDEX templates_user_id_idx ON public.templates USING btree (user_id);


--
-- Name: contacts contacts_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT contacts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: deliveries deliveries_occurrence_id_reminder_occurrences_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.deliveries
    ADD CONSTRAINT deliveries_occurrence_id_reminder_occurrences_id_fk FOREIGN KEY (occurrence_id) REFERENCES public.reminder_occurrences(id) ON DELETE CASCADE;


--
-- Name: interactions interactions_contact_id_contacts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.interactions
    ADD CONSTRAINT interactions_contact_id_contacts_id_fk FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;


--
-- Name: interactions interactions_reminder_id_reminders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.interactions
    ADD CONSTRAINT interactions_reminder_id_reminders_id_fk FOREIGN KEY (reminder_id) REFERENCES public.reminders(id);


--
-- Name: interactions interactions_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.interactions
    ADD CONSTRAINT interactions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: reminder_occurrences reminder_occurrences_reminder_id_reminders_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reminder_occurrences
    ADD CONSTRAINT reminder_occurrences_reminder_id_reminders_id_fk FOREIGN KEY (reminder_id) REFERENCES public.reminders(id) ON DELETE CASCADE;


--
-- Name: reminders reminders_contact_id_contacts_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_contact_id_contacts_id_fk FOREIGN KEY (contact_id) REFERENCES public.contacts(id) ON DELETE CASCADE;


--
-- Name: reminders reminders_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: templates templates_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: neondb_owner
--

ALTER TABLE ONLY public.templates
    ADD CONSTRAINT templates_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser WITH GRANT OPTION;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: cloud_admin
--

ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser WITH GRANT OPTION;


--
-- PostgreSQL database dump complete
--

