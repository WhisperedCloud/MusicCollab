"use client";

import { useEffect, useState } from "react";
import { PersonRow } from "@/components/people/PersonRow";
import { Empty, ErrorNote, Loading, PageHead } from "@/components/ui";
import { GENRES, INSTRUMENTS, useCommunity, type Profile } from "@/lib/community";

// The server returns at most this many musicians
const PAGE_SIZE = 50;

interface Filters {
  q: string;
  instrument: string;
  genre: string;
  following: boolean;
}

const NO_FILTERS: Filters = { q: "", instrument: "", genre: "", following: false };

// A labelled drop-down with an "Any" choice first
function Choice({ id, label, options, value, onChange }: { id: string; label: string; options: readonly string[]; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Any</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </div>
  );
}

// The musicians that match the filters, as ruled rows
function Results({ filters, clear }: { filters: Filters; clear: () => void }) {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.instrument) query.set("instrument", filters.instrument);
  if (filters.genre) query.set("genre", filters.genre);
  if (filters.following) query.set("following", "1");
  const { data, error, loading, reload } = useCommunity<Profile[]>(`/people?${query}`);
  const filtered = filters.q !== "" || filters.instrument !== "" || filters.genre !== "" || filters.following;

  if (error) return <ErrorNote message={error} retry={reload} />;
  if (loading || !data) return <Loading />;
  if (data.length === 0) {
    return (
      <Empty title="No musicians match. Try fewer filters.">
        {filtered && <button type="button" className="btn btn-quiet" onClick={clear}>Clear filters</button>}
      </Empty>
    );
  }

  return (
    <>
      <p role="status" className="mono text-muted num pb-3 border-b border-rule-strong">
        {data.length === PAGE_SIZE ? `First ${PAGE_SIZE} shown` : `${data.length} found`}
      </p>
      <ul>{data.map((person, i) => <PersonRow key={person.userId} person={person} index={i} />)}</ul>
    </>
  );
}

// Find a musician: search by name, filter by skill and genre, or show only people you follow
export default function PeoplePage() {
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [typed, setTyped] = useState("");
  const set = (change: Partial<Filters>) => setFilters((old) => ({ ...old, ...change }));

  // Search a moment after typing stops, not on every key
  useEffect(() => {
    const timer = setTimeout(() => setFilters((old) => (old.q === typed.trim() ? old : { ...old, q: typed.trim() })), 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const clear = () => {
    setTyped("");
    setFilters(NO_FILTERS);
  };

  return (
    <>
      <PageHead title="Find a musician" lead="Search by name. Filter by skill and genre." />

      <form role="search" aria-label="Find a musician" className="grid12 gap-y-4 items-end mb-8" onSubmit={(event) => { event.preventDefault(); set({ q: typed.trim() }); }}>
        <div className="col-span-4 md:col-span-12 lg:col-span-4">
          <label htmlFor="people-q" className="label">Name</label>
          <input id="people-q" type="search" className="field" value={typed} maxLength={50} autoComplete="off" onChange={(event) => setTyped(event.target.value)} />
        </div>
        <div className="col-span-2 md:col-span-4 lg:col-span-3">
          <Choice id="people-skill" label="Skill" options={INSTRUMENTS} value={filters.instrument} onChange={(instrument) => set({ instrument })} />
        </div>
        <div className="col-span-2 md:col-span-4 lg:col-span-3">
          <Choice id="people-genre" label="Genre" options={GENRES} value={filters.genre} onChange={(genre) => set({ genre })} />
        </div>
        <div className="col-span-4 md:col-span-4 lg:col-span-2">
          <button type="button" className="chip w-full justify-center !min-h-11" aria-pressed={filters.following} onClick={() => set({ following: !filters.following })}>People I follow</button>
        </div>
      </form>

      <Results filters={filters} clear={clear} />
    </>
  );
}
