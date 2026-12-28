import { LayoutDashboard, Timer, BookOpen, History, CalendarDays, Target, ChartColumn, ListTodo, NotebookPen, Settings } from 'lucide-react'

export const pages = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, phase: 2 },
  { id: 'timer', label: 'Timer', icon: Timer, phase: 3 },
  { id: 'subjects', label: 'Subjects', icon: BookOpen, phase: 4 },
  { id: 'history', label: 'History', icon: History, phase: 5 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays, phase: 6 },
  { id: 'goals', label: 'Goals', icon: Target, phase: 6 },
  { id: 'analytics', label: 'Analytics', icon: ChartColumn, phase: 7 },
  { id: 'tasks', label: 'Tasks', icon: ListTodo, phase: 8 },
  { id: 'notes', label: 'Notes', icon: NotebookPen, phase: 8 },
  { id: 'settings', label: 'Settings', icon: Settings, phase: 11 },
]
