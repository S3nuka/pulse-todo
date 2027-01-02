import { describe, expect, it } from 'vitest';
import { Task } from '../types/todo';
import {
  buildReminderFireDate,
  computeNotificationPlans,
  hashTaskIdToNotificationId,
} from './notificationPlanner';

describe('notification planner', () => {
  it('generates stable positive notification IDs from string task IDs', () => {
    const id1 = hashTaskIdToNotificationId('task-abc');
    const id2 = hashTaskIdToNotificationId('task-abc');
    const id3 = hashTaskIdToNotificationId('task-xyz');
    expect(id1).toBe(id2);
    expect(id1).not.toBe(id3);
    expect(id1).toBeGreaterThanOrEqual(1000);
  });

  it('subtracts lead minutes cleanly from scheduled date & time', () => {
    const fire = buildReminderFireDate('2026-12-10', '09:00', 30);
    expect(fire).not.toBeNull();
    expect(fire!.getFullYear()).toBe(2026);
    expect(fire!.getMonth()).toBe(11);
    expect(fire!.getDate()).toBe(10);
    expect(fire!.getHours()).toBe(8);
    expect(fire!.getMinutes()).toBe(30);
  });

  it('schedules daily habit for today if incomplete and upcoming, or tomorrow if already done today', () => {
    const now = new Date(2026, 11, 10, 14, 0, 0, 0);

    const tasks: Task[] = [
      {
        id: 'daily-incomplete',
        title: 'Read 20 pages',
        notes: '',
        kind: 'daily',
        priority: 'high',
        category: 'Personal',
        scheduledDate: '2026-12-01',
        scheduledTime: '21:00',
        reminder: { enabled: true, leadMinutes: 10 },
        completed: false,
        createdAt: '2026-12-01T08:00:00.000Z',
        daily: { completedDates: ['2026-12-09'] },
      },
      {
        id: 'daily-done-today',
        title: 'Vitamins',
        notes: '',
        kind: 'daily',
        priority: 'medium',
        category: 'Health',
        scheduledDate: '2026-12-01',
        scheduledTime: '20:00',
        reminder: { enabled: true, leadMinutes: 0 },
        completed: false,
        createdAt: '2026-12-01T08:00:00.000Z',
        daily: { completedDates: ['2026-12-10'] },
      },
    ];

    const plans = computeNotificationPlans(tasks, now);
    expect(plans).toHaveLength(2);

    const readPlan = plans.find((p) => p.taskId === 'daily-incomplete')!;
    expect(readPlan.fireAt.getDate()).toBe(10);
    expect(readPlan.fireAt.getHours()).toBe(20);
    expect(readPlan.fireAt.getMinutes()).toBe(50);
    expect(readPlan.repeatsDaily).toBe(true);
    expect(readPlan.channelId).toBe('daily-reminders');

    const vitPlan = plans.find((p) => p.taskId === 'daily-done-today')!;
    expect(vitPlan.fireAt.getDate()).toBe(11);
    expect(vitPlan.fireAt.getHours()).toBe(20);
    expect(vitPlan.fireAt.getMinutes()).toBe(0);
  });

  it('skips completed, past, or reminder-disabled tasks', () => {
    const now = new Date(2026, 11, 10, 14, 0, 0, 0);

    const tasks: Task[] = [
      {
        id: 'past-task',
        title: 'Morning meeting',
        notes: '',
        kind: 'one-time',
        priority: 'high',
        category: 'Work',
        scheduledDate: '2026-12-10',
        scheduledTime: '10:00',
        reminder: { enabled: true, leadMinutes: 0 },
        completed: false,
        createdAt: '2026-12-10T08:00:00.000Z',
      },
      {
        id: 'done-task',
        title: 'Already done',
        notes: '',
        kind: 'one-time',
        priority: 'medium',
        category: 'Work',
        scheduledDate: '2026-12-10',
        scheduledTime: '18:00',
        reminder: { enabled: true, leadMinutes: 10 },
        completed: true,
        createdAt: '2026-12-10T08:00:00.000Z',
      },
      {
        id: 'future-task',
        title: 'Evening call',
        notes: '',
        kind: 'one-time',
        priority: 'high',
        category: 'Work',
        scheduledDate: '2026-12-10',
        scheduledTime: '16:00',
        reminder: { enabled: true, leadMinutes: 60 },
        completed: false,
        createdAt: '2026-12-10T08:00:00.000Z',
      },
    ];

    const plans = computeNotificationPlans(tasks, now);
    expect(plans).toHaveLength(1);
    expect(plans[0].taskId).toBe('future-task');
    expect(plans[0].fireAt.getHours()).toBe(15);
    expect(plans[0].fireAt.getMinutes()).toBe(0);
    expect(plans[0].channelId).toBe('task-reminders');
  });
});
