import * as calc from '../domain/calc.js';
import { deleteRecord, saveRecord, newId } from './repository.js';
import { data } from './snapshot.js';

/** Marks the current occurrence of a task as done, logs it, and moves the task to its next due date. */
export async function completeTask(taskId: string): Promise<void> {
  const task = data().maintenance.find((item) => item.id === taskId);
  const today = calc.todayIso();
  // The tick is disabled for these too; this guards against a stale page.
  if (!task || !calc.canCompleteTask(task, today)) return;

  await saveRecord('maintenanceLog', {
    id: newId(),
    taskId,
    dueDate: task.nextDue,
    doneAt: today,
    doneBy: task.assignee,
  });

  // A one-time task is finished, so it's removed. Its log entry stays.
  if (task.recurrence === 'once') {
    await deleteRecord('maintenance', taskId);
    return;
  }

  await saveRecord('maintenance', {
    ...task,
    nextDue: calc.snapToSeason(calc.nextDueOnCompletion(task.nextDue, task.recurrence, today), task),
  });
}
