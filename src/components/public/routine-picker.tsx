"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { NativeSelect } from "@/components/ui/input";

type Props = {
  classes: { id: string; name: string }[];
  sections: { id: string; classId: string; name: string }[];
  selectedSection: string;
  labels: { class: string; section: string; show: string };
};

/** Class → section picker. Works as a plain GET form without JavaScript. */
export function RoutinePicker({ classes, sections, selectedSection, labels }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const initialClass = sections.find((s) => s.id === selectedSection)?.classId ?? classes[0]?.id ?? "";
  const [classId, setClassId] = useState(initialClass);
  const options = useMemo(() => sections.filter((s) => s.classId === classId), [sections, classId]);
  const [sectionId, setSectionId] = useState(selectedSection);

  return (
    <form
      method="get"
      className="flex flex-col gap-3 border border-sand-200 bg-white p-4 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`${pathname}?section=${encodeURIComponent(sectionId)}`, { scroll: false });
      }}
    >
      <div className="flex-1 space-y-1.5">
        <label htmlFor="routine-class" className="text-sm font-medium text-sand-800">{labels.class}</label>
        <NativeSelect
          id="routine-class"
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            const first = sections.find((s) => s.classId === e.target.value);
            if (first) setSectionId(first.id);
          }}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex-1 space-y-1.5">
        <label htmlFor="routine-section" className="text-sm font-medium text-sand-800">{labels.section}</label>
        <NativeSelect id="routine-section" name="section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
          {options.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </NativeSelect>
      </div>
      <button type="submit" className="h-10 rounded-sm bg-brand-700 px-5 text-sm font-medium text-white hover:bg-brand-800">
        {labels.show}
      </button>
    </form>
  );
}
