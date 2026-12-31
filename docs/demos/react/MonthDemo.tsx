import { useState } from 'react';
import type { EventDropDetail, RangeSelectDetail } from '@calends/react';
import { MonthCalendar } from '@recipes-react/calendar/MonthCalendar';
import { asInput, describe, sampleEvents, type DemoEvent } from '../sample';

/** The React counterpart of `MonthDemo.vue`, through the React recipe. */
export function MonthDemo() {
    const [events, setEvents] = useState(sampleEvents);
    const [editable, setEditable] = useState(true);
    const [status, setStatus] = useState(
        'Drag an event, stretch its edge, or click or drag across empty days.',
    );
    const [created, setCreated] = useState(0);

    const commit = (label: string) => (detail: EventDropDetail<DemoEvent>) => {
        setEvents((current) =>
            current.map((item) =>
                item.id === detail.event.id
                    ? { ...item, start: asInput(detail.start), end: asInput(detail.end) }
                    : item,
            ),
        );
        setStatus(
            `${label} "${detail.event.title}": ${describe(detail.start)} – ${describe(detail.end)}`,
        );
    };

    function select(range: RangeSelectDetail) {
        const selected = `Selected ${describe(range.start)} – ${describe(range.end)}`;

        if (!editable) {
            setStatus(selected);

            return;
        }

        const next = created + 1;

        setCreated(next);
        setEvents((current) => [
            ...current,
            {
                id: `new-${next}`,
                title: `New event ${next}`,
                start: asInput(range.start),
                end: asInput(range.end),
            },
        ]);
        setStatus(`${selected}, added "New event ${next}"`);
    }

    return (
        <div className="flex flex-col gap-3">
            <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <input
                    type="checkbox"
                    checked={editable}
                    onChange={(event) => {
                        setEditable(event.target.checked);
                    }}
                />
                editable
            </label>

            <MonthCalendar
                events={events}
                editable={editable}
                selectable
                maxLanes={4}
                onEventDrop={commit('Moved')}
                onEventResize={commit('Resized')}
                onRangeSelect={select}
            />

            <p
                className="text-sm text-muted-foreground"
                aria-live="polite"
            >
                {status}
            </p>
        </div>
    );
}
