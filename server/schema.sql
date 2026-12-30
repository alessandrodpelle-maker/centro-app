-- App centro: da eseguire una volta nell'editor SQL di Supabase.
-- Le tabelle non sono leggibili direttamente: si passa solo dalle funzioni qui sotto.
-- admin = segreteria (tutto), lead = responsabile autorizzato (anche schede), staff = istruttore (solo presenze)
create table if not exists members(
  email text primary key check (email = lower(email)),
  name text not null, role text not null default 'staff' check (role in ('admin','lead','staff')));
create sequence if not exists rec_seq;
create table if not exists records(
  kind text not null check (kind in ('period','group','kid','att','day')), id text not null,
  data jsonb, ts bigint not null, author text not null, conflict boolean not null default false,
  seq bigint not null, primary key(kind,id));
create index if not exists records_seq on records(seq);
create table if not exists history(
  op uuid primary key, kind text not null, id text not null, data jsonb, ts bigint not null,
  author text not null, applied boolean not null, conflict boolean not null, at timestamptz not null default now());
create index if not exists history_rec on history(kind,id);
alter table members enable row level security;
alter table records enable row level security;
alter table history enable row level security;
revoke all on members, records, history from anon, authenticated;

create or replace function me() returns members language plpgsql stable security definer set search_path=public as $$
declare m members;
begin
  select * into m from members where email = lower(auth.jwt()->>'email');
  if m.email is null then raise exception 'not_member' using errcode='42501'; end if;
  return m;
end $$;

create or replace function rec_json(r records) returns jsonb language sql immutable set search_path=public as $$
  select jsonb_build_object('kind',r.kind,'id',r.id,'data',r.data,'ts',r.ts,'by',r.author,'conflict',r.conflict,'seq',r.seq) $$;

-- Riceve le modifiche fatte su un telefono, anche senza rete. Ripetere l'invio non crea doppioni.
create or replace function push(ops jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare m members := me(); o jsonb; old records; now_ms bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
  t bigint; clash boolean; win boolean; d jsonb; k text; i text; out_ jsonb := '[]'; bad jsonb := '[]';
begin
  perform pg_advisory_xact_lock(4242); -- le sequenze restano in ordine per chi scarica
  for o in select * from jsonb_array_elements(ops) loop
    k := o->>'kind'; i := o->>'id'; d := nullif(o->'data','null'::jsonb);
    if k is null or i is null or k not in ('period','group','kid','att','day') or length(i) > 200 or length(d::text) > 60000
       or not (m.role = 'admin' or (m.role = 'lead' and k in ('kid','att','day')) or (k = 'att' and d is not null)) then
      bad := bad || jsonb_build_array(o->>'op');
    elsif not exists(select 1 from history where op = (o->>'op')::uuid) then
      old := null; select * into old from records where kind=k and id=i;
      t := least((o->>'ts')::bigint, now_ms + 5000);
      -- modifica fatta senza aver visto quella di un altro, con esito diverso
      clash := old.id is not null and coalesce((o->>'base')::bigint,0) < old.seq and old.author <> m.email and old.data is distinct from d;
      win := old.id is null or coalesce((o->>'base')::bigint,0) >= old.seq or t > old.ts or (t = old.ts and m.email > old.author);
      if win then
        insert into records values(k,i,d,t,m.email,clash,nextval('rec_seq'))
        on conflict(kind,id) do update set data=excluded.data, ts=excluded.ts, author=excluded.author, conflict=excluded.conflict, seq=excluded.seq;
      elsif clash then
        update records set conflict=true, seq=nextval('rec_seq') where kind=k and id=i;
      end if;
      insert into history(op,kind,id,data,ts,author,applied,conflict) values((o->>'op')::uuid,k,i,d,t,m.email,win,clash);
      -- eliminata una scheda, i suoi dati non restano nello storico
      if win and k='kid' and d is null then
        update history set data=null where (kind='kid' and id=i) or (kind='att' and split_part(id,'|',3)=i) or (kind='day' and split_part(id,'|',2)=i);
      end if;
    end if;
    select out_ || coalesce(jsonb_agg(rec_json(r)),'[]') into out_ from records r where kind=k and id=i;
  end loop;
  return jsonb_build_object('now',now_ms,'records',out_,'rejected',bad);
end $$;

create or replace function pull(since bigint) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare m members := me(); r jsonb; s bigint;
begin
  select coalesce(jsonb_agg(rec_json(x) order by x.seq),'[]'), coalesce(max(x.seq),since) into r,s from records x where x.seq > since;
  return jsonb_build_object('now',(extract(epoch from clock_timestamp())*1000)::bigint,'seq',s,'records',r,
    'me',jsonb_build_object('email',m.email,'name',m.name,'role',m.role),
    'names',(select jsonb_object_agg(email,name) from members));
end $$;

create or replace function admin_only() returns void language plpgsql stable security definer set search_path=public as $$
declare m members := me(); begin if m.role <> 'admin' then raise exception 'not_admin' using errcode='42501'; end if; end $$;
create or replace function list_members() returns jsonb language plpgsql stable security definer set search_path=public as $$
begin perform admin_only(); return (select jsonb_agg(to_jsonb(x) order by x.name) from members x); end $$;
create or replace function set_member(p_email text, p_name text, p_role text) returns void language plpgsql security definer set search_path=public as $$
declare m members := me();
begin perform admin_only();
  if lower(trim(p_email)) = m.email and p_role <> 'admin' then raise exception 'self' using errcode='P0001'; end if;
  insert into members values(lower(trim(p_email)),trim(p_name),p_role) on conflict(email) do update set name=excluded.name, role=excluded.role; end $$;
create or replace function del_member(p_email text) returns void language plpgsql security definer set search_path=public as $$
declare m members := me();
begin perform admin_only();
  if lower(p_email) = m.email then raise exception 'self' using errcode='P0001'; end if;
  delete from members where email = lower(p_email); end $$;

revoke execute on function me(), rec_json(records), push(jsonb), pull(bigint), admin_only(), list_members(), set_member(text,text,text), del_member(text) from public, anon, authenticated;
grant execute on function push(jsonb), pull(bigint), list_members(), set_member(text,text,text), del_member(text) to authenticated;
-- Prima segreteria (sostituire): insert into members values('nome@esempio.it','Nome','admin');
