
export interface MigraineAttack {
  id: string;
  startTime: string;
  endTime?: string;
  severity: number; // 0-10
  symptoms: string[];
  notes?: string;
  triggers: { [key: string]: any }; // snapshot of triggers at time of attack
}

export enum MedicationType {
  Preventive = 'preventive',
  Abortive = 'abortive',
  CGRPInhibitor = 'cgrp_inhibitor',
}

export type MOHCategory =
  | 'Non-Opioid Analgesics'
  | 'Combination Analgesics with Caffeine'
  | 'Triptans'
  | 'Ergotamines'
  | 'Opioids or Barbiturates';

export interface Medication {
  id: string;
  name: string;
  type: MedicationType;
  dose?: string;
  reminderTimes?: string[]; // HH:MM format
  reminderEnabled?: boolean;
  mohCategories?: MOHCategory[];
}

export interface MedicationIntake {
  id: string;
  medicationId: string;
  timestamp: string;
  dose: string;
}

export interface Trigger {
  id: string;
  name: string;
}

export interface TriggerLog {
  date: string; // YYYY-MM-DD
  values: {
    [triggerId: string]: boolean;
  };
}

export interface MOHRule {
  medicationType: MOHCategory;
  threshold: number; // days per month
}