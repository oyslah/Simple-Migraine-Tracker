import React, { Suspense } from 'react';
import { MedicationType } from './types.js';
import { DEFAULT_TRIGGERS, DEFAULT_MEDICATIONS, DEFAULT_MOH_RULES, DEFAULT_SYMPTOMS } from './constants.js';
import { MenuIcon, XIcon, ChartBarIcon, CogIcon, Card, HomeIcon } from './components/ui.js';
import { migrateAttacks, migrateTriggerLogs, migrateMedications, migrateMedicationIntakes, migrateTriggers, migrateMohRules, migrateSymptoms } from './services/dataMigration.js';
import ErrorBoundary from './components/ErrorBoundary.js';

const Dashboard = React.lazy(() => import('./components/Dashboard.js'));
const Analytics = React.lazy(() => import('./components/Analytics.js'));
const LogAndSettings = React.lazy(() => import('./components/LogAndSettings.js'));

const useLocalStorage = (
  key,
  initialValue,
  migrationFn
) => {
  const [storedValue, setStoredValue] = React.useState(() => {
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

  const setValue = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error)
    {
      console.error(`Error setting localStorage key “${key}”:`, error);
    }
  };

  return [storedValue, setValue];
};

const AnalyticsErrorFallback = () => (
    React.createElement(Card, { title: "Analytics Error" },
        React.createElement('div', { className: "p-4 border border-dark-danger/50 bg-dark-danger/10 rounded-lg" },
            React.createElement('h3', { className: "font-semibold text-dark-danger" }, "Could Not Load Analytics"),
            React.createElement('p', { className: "text-dark-text-secondary mt-2" }, "An unexpected error occurred while trying to render the analytics charts."),
            React.createElement('p', { className: "text-dark-text-secondary mt-1" }, "This can sometimes be caused by corrupted data. Please try the following:"),
            React.createElement('ul', { className: "list-disc list-inside text-sm text-dark-text-secondary mt-2 pl-2" },
                React.createElement('li', null, "Go to the \"Log & Settings\" tab and verify your attack and medication history for any invalid entries."),
                React.createElement('li', null, "Try refreshing the application.")
            )
        )
    )
);

const App = () => {
  const [attacks, setAttacks] = useLocalStorage('mygraine_attacks', [], migrateAttacks);
  const [medications, setMedications] = useLocalStorage('mygraine_medications', DEFAULT_MEDICATIONS, migrateMedications);
  const [medicationIntakes, setMedicationIntakes] = useLocalStorage('mygraine_medication_intakes', [], migrateMedicationIntakes);
  const [triggers, setTriggers] = useLocalStorage('mygraine_triggers', DEFAULT_TRIGGERS, migrateTriggers);
  const [symptoms, setSymptoms] = useLocalStorage('mygraine_symptoms', DEFAULT_SYMPTOMS, migrateSymptoms);
  const [triggerLogs, setTriggerLogs] = useLocalStorage('mygraine_trigger_logs', [], migrateTriggerLogs);
  const [mohRules, setMohRules] = useLocalStorage('mygraine_moh_rules', DEFAULT_MOH_RULES, migrateMohRules);
  
  const [currentView, setCurrentView] = React.useState('home');
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);

  const safeTimeSort = (a, b) => {
    try {
      const timeA = a ? new Date(a).getTime() : 0;
      const timeB = b ? new Date(b).getTime() : 0;
      if (isNaN(timeA) || isNaN(timeB)) return 0;
      return timeB - timeA;
    } catch {
      return 0;
    }
  };

  const addAttack = (attack) => setAttacks(prev => [...prev, attack].sort((a,b) => safeTimeSort(a.startTime, b.startTime)));
  const updateAttack = (updatedAttack) => setAttacks(prev => prev.map(a => a.id === updatedAttack.id ? updatedAttack : a));
  const deleteAttack = (attackId) => setAttacks(prev => prev.filter(a => a.id !== attackId));
  
  const addMedicationIntake = (intake) => setMedicationIntakes(prev => [...prev, intake].sort((a,b) => safeTimeSort(a.timestamp, b.timestamp)));
  const updateMedicationIntake = (updatedIntake) => {
    setMedicationIntakes(prev => 
        prev.map(intake => intake.id === updatedIntake.id ? updatedIntake : intake)
            .sort((a, b) => safeTimeSort(a.timestamp, b.timestamp))
    );
  };
  const deleteMedicationIntake = (intakeId) => {
      setMedicationIntakes(prev => prev.filter(i => i.id !== intakeId));
  }
  
  const upsertTriggerLog = (log) => {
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

  const sortedAttacks = React.useMemo(() => {
    try {
        return [...attacks].sort((a, b) => safeTimeSort(a.startTime, b.startTime));
    } catch (e) {
        console.error("Failed to sort attacks:", e);
        return attacks; // Return unsorted on error to prevent crash
    }
}, [attacks]);

  const navItems = [
    { id: 'home', label: 'Home', icon: React.createElement(HomeIcon), view: 'home' },
    { id: 'analytics', label: 'Analytics', icon: React.createElement(ChartBarIcon), view: 'analytics' },
    { id: 'log_settings', label: 'Log & Settings', icon: React.createElement(CogIcon), view: 'log_settings' },
  ];

  const renderView = () => {
    switch (currentView) {
      case 'home':
        return React.createElement(Dashboard, {
          attacks: sortedAttacks,
          triggers: triggers,
          triggerLogs: triggerLogs,
          addAttack: addAttack,
          updateAttack: updateAttack,
          deleteAttack: deleteAttack,
          upsertTriggerLog: upsertTriggerLog,
          medications: medications,
          addMedicationIntake: addMedicationIntake,
          symptoms: symptoms,
          setSymptoms: setSymptoms
        });
      case 'analytics':
        return React.createElement(ErrorBoundary, { fallback: React.createElement(AnalyticsErrorFallback) },
            React.createElement(Analytics, {
              attacks: attacks,
              triggerLogs: triggerLogs,
              medicationIntakes: medicationIntakes,
              medications: medications,
              triggers: triggers,
              mohRules: mohRules
            })
        );
      case 'log_settings':
        return React.createElement(LogAndSettings, {
          attacks: sortedAttacks,
          updateAttack: updateAttack,
          deleteAttack: deleteAttack,
          medications: medications,
          setMedications: setMedications,
          medicationIntakes: medicationIntakes,
          addMedicationIntake: addMedicationIntake,
          updateMedicationIntake: updateMedicationIntake,
          deleteMedicationIntake: deleteMedicationIntake,
          triggers: triggers,
          setTriggers: setTriggers,
          symptoms: symptoms,
          setSymptoms: setSymptoms,
          triggerLogs: triggerLogs,
          upsertTriggerLog: upsertTriggerLog,
          mohRules: mohRules,
          setMohRules: setMohRules,
          appData: { attacks, medications, medicationIntakes, triggers, triggerLogs, mohRules, symptoms },
          setAppData: (data) => {
            setAttacks(data.attacks || []);
            setMedications(data.medications || []);
            setMedicationIntakes(data.medicationIntakes || []);
            setTriggers(data.triggers || []);
            setTriggerLogs(data.triggerLogs || []);
            setMohRules(data.mohRules || []);
            setSymptoms(data.symptoms || DEFAULT_SYMPTOMS);
          }
        });
      default:
        return React.createElement(Dashboard, {
          attacks: sortedAttacks,
          triggers: triggers,
          triggerLogs: triggerLogs,
          addAttack: addAttack,
          updateAttack: updateAttack,
          deleteAttack: deleteAttack,
          upsertTriggerLog: upsertTriggerLog,
          medications: medications,
          addMedicationIntake: addMedicationIntake,
          symptoms: symptoms,
          setSymptoms: setSymptoms
        });
    }
  };

  const LoadingFallback = () => (
    React.createElement('div', { className: "w-full h-full flex items-center justify-center" },
        React.createElement('p', { className: "text-dark-text-secondary" }, "Loading...")
    )
  );

  return (
    React.createElement('div', { className: "min-h-screen bg-dark-bg text-dark-text-primary flex" },
      React.createElement('aside', { className: `bg-dark-bg-secondary w-64 absolute inset-y-0 left-0 transform ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:relative md:translate-x-0 transition-transform duration-200 ease-in-out z-30` },
        React.createElement('div', { className: "p-5 flex items-center justify-between" },
          React.createElement('h1', { className: "text-2xl font-bold text-dark-primary" }, "Migraine Tracker"),
          React.createElement('button', { onClick: () => setIsMenuOpen(false), className: "md:hidden text-dark-text-secondary" },
            React.createElement(XIcon)
          )
        ),
        React.createElement('nav', { className: "mt-8" },
          navItems.map(item => (
            React.createElement('button',
              {
                key: item.id,
                onClick: () => {
                  setCurrentView(item.view);
                  setIsMenuOpen(false);
                },
                className: `w-full flex items-center px-6 py-3 text-left transition-colors duration-200 ${currentView === item.view ? 'bg-dark-bg text-dark-primary' : 'hover:bg-dark-bg text-dark-text-secondary'}`
              },
              React.createElement('span', { className: "w-6 h-6" }, item.icon),
              React.createElement('span', { className: "mx-4 font-medium" }, item.label)
            )
          ))
        )
      ),

      React.createElement('main', { className: "flex-1 flex flex-col" },
        React.createElement('header', { className: "bg-dark-bg-secondary p-4 flex items-center justify-between md:hidden" },
          React.createElement('button', { onClick: () => setIsMenuOpen(true) },
            React.createElement(MenuIcon)
          ),
          React.createElement('h1', { className: "text-lg font-bold text-dark-primary" }, "Migraine Tracker"),
          React.createElement('div', null)
        ),
        React.createElement('div', { className: "flex-1 p-4 md:p-8 overflow-y-auto" },
          React.createElement(Suspense, { fallback: React.createElement(LoadingFallback) },
            renderView()
          )
        )
      )
    )
  );
};

export default App;
