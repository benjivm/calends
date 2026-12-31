import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';

export type GanttTrackProps = PrimitiveElementProps;

/** A row's day axis: drops and selections are measured against its width. */
export function GanttTrack(props: GanttTrackProps) {
    const { gantt } = useCalendarContext('GanttTrack');

    return (
        <Primitive
            {...props}
            data-drop="dayaxis"
            data-axis-start={gantt.start.toString()}
            data-axis-days={gantt.axisDays}
        />
    );
}
