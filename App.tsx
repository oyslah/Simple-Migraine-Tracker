


import React, { Suspense } from 'react';
import { MigraineAttack, Medication, MedicationIntake, Trigger, TriggerLog, MOHRule, MedicationType } from './types';
import { DEFAULT_TRIGGERS, DEFAULT_MEDICATIONS, DEFAULT_MOH_RULES, DEFAULT_SYMPTOMS } from './constants';
import { MenuIcon, XIcon, ChartBarIcon, CogIcon, BellIcon, Card, HomeIcon } from './components/ui';
import { Modal, Button } from './components/ui';
import { migrateAttacks, migrateTriggerLogs, migrateMedications, migrateMedicationIntakes, migrateTriggers, migrateMohRules, migrateSymptoms } from './services/dataMigration';
import ErrorBoundary from './components/ErrorBoundary';
import { toLocalDateString } from './services/utils';

const Dashboard = React.lazy(() => import('./components/Dashboard'));
const Analytics = React.lazy(() => import('./components/Analytics'));
const LogAndSettings = React.lazy(() => import('./components/LogAndSettings'));

type View = 'home' | 'analytics' | 'log_settings';

const useLocalStorage = <T,>(
  key: string,
  initialValue: T,
  migrationFn?: (data: any) => T
): [T, React.Dispatch<React.SetStateAction<T>>] => {
  const [storedValue, setStoredValue] = React.useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item === null) {
        return initialValue;
      }
      
      let parsed = JSON.parse(item);

      // If a migration function is provided, run it on the parsed data.
      if (migrationFn) {
        parsed = migrationFn(parsed);
      }

      return parsed ?? initialValue;
    } catch (error) {
      console.error(`Error reading or migrating localStorage key “${key}”:`, error);
      return initialValue;
    }
  });

  const setValue: React.Dispatch<React.SetStateAction<T>> = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error(`Error setting localStorage key “${key}”:`, error);
    }
  };

  return [storedValue, setValue];
};

const AnalyticsErrorFallback = () => (
    <Card title="Analytics Error">
        <div className="p-4 border border-dark-danger/50 bg-dark-danger/10 rounded-lg">
             <h3 className="font-semibold text-dark-danger">Could Not Load Analytics</h3>
            <p className="text-dark-text-secondary mt-2">An unexpected error occurred while trying to render the analytics charts.</p>
            <p className="text-dark-text-secondary mt-1">This can sometimes be caused by corrupted data. Please try the following:</p>
            <ul className="list-disc list-inside text-sm text-dark-text-secondary mt-2 pl-2">
                <li>Go to the "Log & Settings" tab and verify your attack and medication history for any invalid entries.</li>
                <li>Try refreshing the application.</li>
            </ul>
        </div>
    </Card>
);

const App = () => {
  const [attacks, setAttacks] = useLocalStorage<MigraineAttack[]>('mygraine_attacks', [], migrateAttacks);
  const [medications, setMedications] = useLocalStorage<Medication[]>('mygraine_medications', DEFAULT_MEDICATIONS, migrateMedications);
  const [medicationIntakes, setMedicationIntakes] = useLocalStorage<MedicationIntake[]>('mygraine_medication_intakes', [], migrateMedicationIntakes);
  const [triggers, setTriggers] = useLocalStorage<Trigger[]>('mygraine_triggers', DEFAULT_TRIGGERS, migrateTriggers);
  const [symptoms, setSymptoms] = useLocalStorage<string[]>('mygraine_symptoms', DEFAULT_SYMPTOMS, migrateSymptoms);
  const [triggerLogs, setTriggerLogs] = useLocalStorage<TriggerLog[]>('mygraine_trigger_logs', [], migrateTriggerLogs);
  const [mohRules, setMohRules] = useLocalStorage<MOHRule[]>('mygraine_moh_rules', DEFAULT_MOH_RULES, migrateMohRules);
  const [checkinReminderEnabled, setCheckinReminderEnabled] = useLocalStorage<boolean>('mygraine_checkin_reminder_enabled', true);
  const [checkinReminderTime, setCheckinReminderTime] = useLocalStorage<string>('mygraine_checkin_reminder_time', '20:00');
  const [ongoingAttackReminderEnabled, setOngoingAttackReminderEnabled] = useLocalStorage<boolean>('mygraine_ongoing_attack_reminder_enabled', true);
  const [ongoingAttackReminderFrequency, setOngoingAttackReminderFrequency] = useLocalStorage<number>('mygraine_ongoing_attack_reminder_frequency', 2); // in hours
  const [lastOngoingNotification, setLastOngoingNotification] = useLocalStorage<{ attackId: string; timestamp: string } | null>('mygraine_last_ongoing_notification', null);
  
  const [currentView, setCurrentView] = React.useState<View>('home');
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  
  const [dueReminders, setDueReminders] = React.useState<Medication[]>([]);
  const reminderIntervalRef = React.useRef<number | null>(null);

  // Reminder checking logic - refactored for stability
  const checkReminders = React.useCallback(() => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5); // HH:MM

    setDueReminders(currentDueReminders => {
        const dueNow = medications.filter(med => 
            med.type === MedicationType.Preventive && 
            med.reminderEnabled &&
            med.reminderTimes?.includes(currentTime) &&
            !currentDueReminders.some(dr => dr.id === med.id)
        );

        if (dueNow.length > 0) {
            // Trigger push notifications if permission is granted
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                dueNow.forEach(med => {
                    new Notification('Migraine Tracker: Medication Reminder', {
                        body: `It's time to take ${med.name} (${med.dose || 'your prescribed dose'}).`,
                        tag: `migraine-moose-reminder-${med.id}` // Prevents duplicate notifications
                    });
                });
            }
            return [...currentDueReminders, ...dueNow];
        }
        return currentDueReminders;
    });
  }, [medications]);

  React.useEffect(() => {
    checkReminders(); // check on load
    const intervalId = setInterval(checkReminders, 60000); // check every minute
    return () => clearInterval(intervalId);
  }, [checkReminders]);
  
  // Daily Check-in Reminder Logic
  const checkCheckinReminder = React.useCallback(() => {
    if (!checkinReminderEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
        return;
    }

    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5); // HH:MM

    if (currentTime === checkinReminderTime) {
        const todayDate = toLocalDateString(now);
        const hasCheckedInToday = triggerLogs.some(log => log.date === todayDate);

        if (!hasCheckedInToday) {
            new Notification('Migraine Tracker: Daily Check-in', {
                body: "Don't forget to log your potential triggers for today!",
                tag: `migraine-moose-checkin-reminder-${todayDate}` // Prevents duplicate notifications for the same day
            });
        }
    }
  }, [checkinReminderEnabled, checkinReminderTime, triggerLogs]);
  
  React.useEffect(() => {
    // Check on load to handle cases where the app is opened at the exact reminder time.
    checkCheckinReminder();
    // Set up an interval to check every minute.
    const intervalId = setInterval(checkCheckinReminder, 60000);
    return () => clearInterval(intervalId);
  }, [checkCheckinReminder]);

  // Ongoing Attack Reminder Logic
  const checkOngoingAttackReminder = React.useCallback(() => {
      if (!ongoingAttackReminderEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
          return;
      }

      const ongoingAttack = attacks[0] && !attacks[0].endTime ? attacks[0] : null;

      if (!ongoingAttack) {
          if (lastOngoingNotification) {
              setLastOngoingNotification(null);
          }
          return;
      }
      
      if (lastOngoingNotification && lastOngoingNotification.attackId !== ongoingAttack.id) {
            setLastOngoingNotification(null);
            return;
      }
      
      const now = new Date();
      const frequencyInMs = ongoingAttackReminderFrequency * 60 * 60 * 1000;
      
      const lastNotifiedTime = lastOngoingNotification ? new Date(lastOngoingNotification.timestamp).getTime() : new Date(ongoingAttack.startTime).getTime();
      
      if (now.getTime() - lastNotifiedTime >= frequencyInMs) {
          const startTime = new Date(ongoingAttack.startTime);
          const diffMs = now.getTime() - startTime.getTime();
          const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
          const totalDays = Math.floor(totalHours / 24);
          const remainingHours = totalHours % 24;

          let durationText = '';
          if (totalDays > 0) {
              durationText += `${totalDays} day${totalDays !== 1 ? 's' : ''}`;
              if (remainingHours > 0) {
                    durationText += ` and ${remainingHours} hour${remainingHours !== 1 ? 's' : ''}`;
              }
          } else {
              durationText = `${totalHours} hour${totalHours !== 1 ? 's' : ''}`;
          }

          new Notification('Migraine Tracker: Ongoing Attack', {
              body: `You have been having a migraine attack for ${durationText}. Has anything changed?`,
              tag: `migraine-moose-ongoing-attack-${ongoingAttack.id}`
          });

          setLastOngoingNotification({
              attackId: ongoingAttack.id,
              timestamp: now.toISOString()
          });
      }
  }, [attacks, ongoingAttackReminderEnabled, ongoingAttackReminderFrequency, lastOngoingNotification, setLastOngoingNotification]);
  
  React.useEffect(() => {
      checkOngoingAttackReminder();
      const intervalId = setInterval(checkOngoingAttackReminder, 60000);
      return () => clearInterval(intervalId);
  }, [checkOngoingAttackReminder]);

  const safeTimeSort = (a: string | undefined, b: string | undefined) => {
    try {
      const timeA = a ? new Date(a).getTime() : 0;
      const timeB = b ? new Date(b).getTime() : 0;
      if (isNaN(timeA) || isNaN(timeB)) return 0;
      return timeB - timeA;
    } catch {
      return 0;
    }
  };

  const addAttack = (attack: MigraineAttack) => setAttacks(prev => [...prev, attack].sort((a,b) => safeTimeSort(a.startTime, b.startTime)));
  const updateAttack = (updatedAttack: MigraineAttack) => setAttacks(prev => prev.map(a => a.id === updatedAttack.id ? updatedAttack : a));
  const deleteAttack = (attackId: string) => setAttacks(prev => prev.filter(a => a.id !== attackId));
  
  const addMedicationIntake = (intake: MedicationIntake) => setMedicationIntakes(prev => [...prev, intake].sort((a,b) => safeTimeSort(a.timestamp, b.timestamp)));
  const updateMedicationIntake = (updatedIntake: MedicationIntake) => {
    setMedicationIntakes(prev => 
        prev.map(intake => intake.id === updatedIntake.id ? updatedIntake : intake)
            .sort((a, b) => safeTimeSort(a.timestamp, b.timestamp))
    );
  };
  const deleteMedicationIntake = (intakeId: string) => {
      setMedicationIntakes(prev => prev.filter(i => i.id !== intakeId));
  }
  
  const upsertTriggerLog = (log: TriggerLog) => {
    setTriggerLogs(prevLogs => {
        const newLogs = [...prevLogs];
        const logIndex = newLogs.findIndex(l => l.date === log.date);

        if (logIndex > -1) {
            // Update existing log immutably
            const existingLog = newLogs[logIndex];
            newLogs[logIndex] = {
                ...existingLog,
                values: {
                    ...existingLog.values,
                    ...log.values
                }
            };
        } else {
            // Add new log
            newLogs.push(log);
        }

        // Always re-sort the entire array to guarantee consistency
        return newLogs.sort((a, b) => safeTimeSort(a.date, b.date));
    });
  };

  const handleConfirmReminders = () => {
    const now = new Date().toISOString();
    dueReminders.forEach(med => {
        addMedicationIntake({
            id: `intake-${Date.now()}-${med.id}`,
            medicationId: med.id,
            timestamp: now,
            dose: med.dose || 'N/A'
        });
    });
    setDueReminders([]);
    if(reminderIntervalRef.current) clearTimeout(reminderIntervalRef.current);
  };

  const handleSnoozeReminder = () => {
    // Re-prompt in 30 minutes
    if(reminderIntervalRef.current) clearTimeout(reminderIntervalRef.current);
    const reminderMeds = [...dueReminders];
    setDueReminders([]);
    reminderIntervalRef.current = window.setTimeout(() => {
        setDueReminders(reminderMeds);
    }, 30 * 60 * 1000);
  };

  const handleDismissReminder = () => {
      // Snooze for 5 minutes. The reminder will reappear until confirmed.
      if(reminderIntervalRef.current) clearTimeout(reminderIntervalRef.current);
      const reminderMeds = [...dueReminders];
      setDueReminders([]);
      reminderIntervalRef.current = window.setTimeout(() => {
          setDueReminders(reminderMeds);
      }, 5 * 60 * 1000);
  }

  const sortedAttacks = React.useMemo(() => {
    try {
        return [...attacks].sort((a, b) => safeTimeSort(a.startTime, b.startTime));
    } catch (e) {
        console.error("Failed to sort attacks:", e);
        return attacks; // Return unsorted on error to prevent crash
    }
}, [attacks]);

  const navItems = [
    { id: 'home', label: 'Home', icon: <HomeIcon />, view: 'home' as View },
    { id: 'analytics', label: 'Analytics', icon: <ChartBarIcon />, view: 'analytics' as View },
    { id: 'log_settings', label: 'Log & Settings', icon: <CogIcon />, view: 'log_settings' as View },
  ];

  const renderView = () => {
    switch (currentView) {
      case 'home':
        return <Dashboard 
          attacks={sortedAttacks}
          triggers={triggers}
          triggerLogs={triggerLogs}
          addAttack={addAttack}
          updateAttack={updateAttack}
          deleteAttack={deleteAttack}
          upsertTriggerLog={upsertTriggerLog}
          medications={medications}
          addMedicationIntake={addMedicationIntake}
          symptoms={symptoms}
          setSymptoms={setSymptoms}
          />;
      case 'analytics':
        return (
            <ErrorBoundary fallback={<AnalyticsErrorFallback />}>
                <Analytics 
                  attacks={attacks}
                  triggerLogs={triggerLogs}
                  medicationIntakes={medicationIntakes}
                  medications={medications}
                  triggers={triggers}
                  mohRules={mohRules}
                />
            </ErrorBoundary>
        );
      case 'log_settings':
        return <LogAndSettings
          attacks={sortedAttacks}
          updateAttack={updateAttack}
          deleteAttack={deleteAttack}
          medications={medications}
          setMedications={setMedications}
          medicationIntakes={medicationIntakes}
          addMedicationIntake={addMedicationIntake}
          updateMedicationIntake={updateMedicationIntake}
          deleteMedicationIntake={deleteMedicationIntake}
          triggers={triggers}
          setTriggers={setTriggers}
          symptoms={symptoms}
          setSymptoms={setSymptoms}
          triggerLogs={triggerLogs}
          upsertTriggerLog={upsertTriggerLog}
          mohRules={mohRules}
          setMohRules={setMohRules}
          checkinReminderEnabled={checkinReminderEnabled}
          setCheckinReminderEnabled={setCheckinReminderEnabled}
          checkinReminderTime={checkinReminderTime}
          setCheckinReminderTime={setCheckinReminderTime}
          ongoingAttackReminderEnabled={ongoingAttackReminderEnabled}
          setOngoingAttackReminderEnabled={setOngoingAttackReminderEnabled}
          ongoingAttackReminderFrequency={ongoingAttackReminderFrequency}
          setOngoingAttackReminderFrequency={setOngoingAttackReminderFrequency}
          appData={{ attacks, medications, medicationIntakes, triggers, triggerLogs, mohRules, symptoms, checkinReminderEnabled, checkinReminderTime, ongoingAttackReminderEnabled, ongoingAttackReminderFrequency }}
          setAppData={(data) => {
            setAttacks(data.attacks);
            setMedications(data.medications);
            setMedicationIntakes(data.medicationIntakes);
            setTriggers(data.triggers);
            setTriggerLogs(data.triggerLogs);
            setMohRules(data.mohRules);
            setSymptoms(data.symptoms || DEFAULT_SYMPTOMS);
            setCheckinReminderEnabled(data.checkinReminderEnabled ?? true);
            setCheckinReminderTime(data.checkinReminderTime || '20:00');
            setOngoingAttackReminderEnabled(data.ongoingAttackReminderEnabled ?? true);
            setOngoingAttackReminderFrequency(data.ongoingAttackReminderFrequency ?? 2);
          }}
          />;
      default:
        return <Dashboard 
          attacks={sortedAttacks}
          triggers={triggers}
          triggerLogs={triggerLogs}
          addAttack={addAttack}
          updateAttack={updateAttack}
          deleteAttack={deleteAttack}
          upsertTriggerLog={upsertTriggerLog}
          medications={medications}
          addMedicationIntake={addMedicationIntake}
          symptoms={symptoms}
          setSymptoms={setSymptoms}
          />;
    }
  };

  const LoadingFallback = () => (
    <div className="w-full h-full flex items-center justify-center">
        <p className="text-dark-text-secondary">Loading...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-dark-bg text-dark-text-primary flex">
      {/* Sidebar */}
      <aside className={`bg-dark-bg-secondary w-64 absolute inset-y-0 left-0 transform ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 transition-transform duration-200 ease-in-out z-30`}>
        <div className="p-5 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-dark-primary">Migraine Tracker</h1>
          <button onClick={() => setIsMenuOpen(false)} className="md:hidden text-dark-text-secondary">
            <XIcon />
          </button>
        </div>
        <nav className="mt-8">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => {
                setCurrentView(item.view);
                setIsMenuOpen(false);
              }}
              className={`w-full flex items-center px-6 py-3 text-left transition-colors duration-200 ${currentView === item.view ? 'bg-dark-bg text-dark-primary' : 'hover:bg-dark-bg text-dark-text-secondary'}`}
            >
              <span className="w-6 h-6">{item.icon}</span>
              <span className="mx-4 font-medium">{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col">
        <header className="bg-dark-bg-secondary p-4 flex items-center justify-between md:hidden">
          <button onClick={() => setIsMenuOpen(true)}>
            <MenuIcon />
          </button>
          <h1 className="text-lg font-bold text-dark-primary">Migraine Tracker</h1>
          <div></div>
        </header>
        <div className="flex-1 p-4 md:p-8 overflow-y-auto">
          <Suspense fallback={<LoadingFallback />}>
            {renderView()}
          </Suspense>
        </div>
      </main>

      <Modal isOpen={dueReminders.length > 0} onClose={handleDismissReminder} title="Medication Reminder">
          <div className="space-y-2">
            <div className='flex items-center gap-2 text-dark-warning mb-4'>
              <BellIcon />
              <p className="font-semibold">It's time to take your preventive medication(s):</p>
            </div>
              <ul className='list-disc list-inside'>
              {dueReminders.map(med => (
                  <li key={med.id}>{med.name} ({med.dose})</li>
              ))}
              </ul>
          </div>
          <div className="mt-6 flex justify-end space-x-2">
            <Button variant="secondary" onClick={handleDismissReminder}>Dismiss</Button>
            <Button variant="secondary" onClick={handleSnoozeReminder}>Snooze 30 min</Button>
            <Button variant="primary" onClick={handleConfirmReminders}>Confirm All Taken</Button>
          </div>
      </Modal>
    </div>
  );
};

export default App;