import * as React from 'react';
import { MedicationType } from '../types.js';
import { Card, Button, Modal, Label, Input, Select, Textarea, TrashIcon, PlusIcon, TabButton, Chip, BellIcon } from './ui.js';
import AttackLogModal from './AttackLogModal.js';
import { safeFormatDateTime, safeToDateTimeLocal } from '../services/utils.js';
import { MOH_CATEGORIES } from '../constants.js';

const MedicationModal = ({ isOpen, onClose, onSave, medication }) => {
    const [name, setName] = React.useState('');
    const [type, setType] = React.useState(MedicationType.Abortive);
    const [dose, setDose] = React.useState('');
    const [reminderEnabled, setReminderEnabled] = React.useState(false);
    const [reminderTimes, setReminderTimes] = React.useState(['08:00']);
    const [mohCategories, setMohCategories] = React.useState([]);

    React.useEffect(() => {
        if(isOpen) {
            setName(medication?.name || '');
            setType(medication?.type || MedicationType.Abortive);
            setDose(medication?.dose || '');
            setReminderEnabled(medication?.reminderEnabled || false);
            setReminderTimes(medication?.reminderTimes?.length ? medication.reminderTimes : ['08:00']);
            setMohCategories(medication?.mohCategories || []);
        }
    }, [isOpen, medication]);
    
    const handleTimeChange = (index, value) => {
        setReminderTimes(prev => {
            const newTimes = [...prev];
            newTimes[index] = value;
            return newTimes;
        });
    };

    const handleAddTime = () => {
        setReminderTimes(prev => [...prev, '']);
    };

    const handleRemoveTime = (index) => {
        if (reminderTimes.length > 1) {
            setReminderTimes(prev => prev.filter((_, i) => i !== index));
        }
    };

    const handleCategoryToggle = (category) => {
        setMohCategories(prev => 
            prev.includes(category) 
                ? prev.filter(c => c !== category)
                : [...prev, category]
        );
    };
    
    const handleReminderToggle = (e) => {
        const isEnabled = e.target.checked;
        setReminderEnabled(isEnabled);
        
        if (!isEnabled || typeof Notification === 'undefined') {
            return;
        }

        if (Notification.permission === 'default') {
            Notification.requestPermission().then(permission => {
                if (permission === 'denied') {
                    alert("You've blocked notifications. To get reminders, you'll need to enable them for the app in your device's settings.");
                }
            });
        } else if (Notification.permission === 'denied') {
            alert("Notifications are blocked. To get reminders, please go to the 'App Settings' tab or update the notification settings for this app.");
        }
    };

    const handleSave = () => {
        onSave({
            id: medication?.id || '',
            name, 
            type, 
            dose, 
            reminderEnabled: type === MedicationType.Preventive ? reminderEnabled : undefined, 
            reminderTimes: type === MedicationType.Preventive ? reminderTimes.filter(t => t) : undefined,
            mohCategories: type === MedicationType.Abortive ? mohCategories : undefined,
        });
    };

    return React.createElement(Modal, { isOpen: isOpen, onClose: onClose, title: medication ? "Edit Medication" : "Add Medication" },
        React.createElement('div', { className: "space-y-4" },
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "medName" }, "Name"),
                React.createElement(Input, { id: "medName", value: name, onChange: e => setName(e.target.value) })
            ),
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "medDose" }, "Dose (e.g., 50mg)"),
                React.createElement(Input, { id: "medDose", value: dose, onChange: e => setDose(e.target.value) })
            ),
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "medType" }, "Type"),
                React.createElement(Select, { id: "medType", value: type, onChange: e => setType(e.target.value) },
                    React.createElement('option', { value: MedicationType.Abortive }, "Abortive"),
                    React.createElement('option', { value: MedicationType.Preventive }, "Preventive"),
                    React.createElement('option', { value: MedicationType.CGRPInhibitor }, "CGRP Inhibitor")
                )
            ),

            type === MedicationType.Abortive && React.createElement('div', { className: "space-y-2 pt-4 mt-4 border-t border-dark-border" },
                React.createElement(Label, null, "Medication Overuse Category"),
                React.createElement('p', { className: "text-xs text-dark-text-secondary mb-2" }, "Select all categories that apply for MOH tracking. For medications like Excedrin (e.g., aspirin, acetaminophen, caffeine), select 'Combination Analgesics with Caffeine'."),
                React.createElement('div', { className: "flex flex-wrap gap-2" },
                    MOH_CATEGORIES.map(category => (
                        React.createElement(Chip,
                            {
                                key: category,
                                selected: mohCategories.includes(category),
                                onClick: () => handleCategoryToggle(category)
                            },
                            category
                        )
                    ))
                )
            ),
            
            type === MedicationType.Preventive && React.createElement('div', { className: "space-y-4 pt-4 mt-4 border-t border-dark-border" },
                React.createElement('div', { className: "flex items-center space-x-2" },
                    React.createElement('input', { type: "checkbox", id: "reminder", checked: reminderEnabled, onChange: handleReminderToggle, className: "h-4 w-4 rounded border-dark-border text-dark-primary focus:ring-dark-primary" }),
                    React.createElement(Label, { htmlFor: "reminder", className: "mb-0" }, "Enable daily reminder(s)?")
                ),
                reminderEnabled && React.createElement('div', { className: "space-y-2" },
                    React.createElement(Label, null, "Reminder Times"),
                    reminderTimes.map((time, index) => (
                        React.createElement('div', { key: index, className: "flex items-center gap-2" },
                            React.createElement(Input,
                                {
                                    type: "time",
                                    value: time,
                                    onChange: e => handleTimeChange(index, e.target.value),
                                    className: "flex-grow"
                                }
                            ),
                            React.createElement(Button,
                                {
                                    variant: "danger",
                                    onClick: () => handleRemoveTime(index),
                                    disabled: reminderTimes.length <= 1,
                                    className: `p-2 ${reminderTimes.length <= 1 ? 'cursor-not-allowed opacity-50' : ''}`,
                                    "aria-label": "Remove time"
                                },
                                React.createElement(TrashIcon)
                            )
                        )
                    )),
                    React.createElement(Button, { variant: "secondary", onClick: handleAddTime, className: "mt-2 text-sm w-full" },
                        React.createElement(PlusIcon), " Add another time"
                    )
                )
            )
        ),
        React.createElement('div', { className: "mt-6 flex justify-end gap-2" },
            React.createElement(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
            React.createElement(Button, { onClick: handleSave }, "Save")
        )
    );
};

const MedicationIntakeEditModal = ({ isOpen, onClose, onSave, intake, medications }) => {
    const [medicationId, setMedicationId] = React.useState('');
    const [timestamp, setTimestamp] = React.useState('');
    const [dose, setDose] = React.useState('');

    React.useEffect(() => {
        if (isOpen && intake) {
            setMedicationId(intake.medicationId);
            setTimestamp(safeToDateTimeLocal(intake.timestamp));
            setDose(intake.dose);
        }
    }, [isOpen, intake]);

    const handleSave = () => {
        if (!intake) return;
        if (!medicationId || !timestamp) {
            alert("Please fill out all fields.");
            return;
        }
        try {
            const intakeDate = new Date(timestamp);
            if (isNaN(intakeDate.getTime())) throw new Error("Invalid timestamp");

            onSave({
                ...intake,
                medicationId,
                timestamp: intakeDate.toISOString(),
                dose,
            });
            onClose();
        } catch (error) {
            console.error("Error updating medication intake:", error);
            alert("Could not save. Please ensure the date and time are valid.");
        }
    };

    return React.createElement(Modal, { isOpen: isOpen, onClose: onClose, title: "Edit Medication Intake" },
        React.createElement('div', { className: "space-y-4" },
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "med-select-edit" }, "Medication"),
                React.createElement(Select, 
                    {
                        id: "med-select-edit", 
                        value: medicationId, 
                        onChange: e => {
                            const newMedId = e.target.value;
                            setMedicationId(newMedId);
                            const selectedMed = medications.find(m => m.id === newMedId);
                            setDose(selectedMed?.dose || '');
                        }
                    },
                    medications.map(m => React.createElement('option', { key: m.id, value: m.id }, m.name))
                )
            ),
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "med-dose-edit" }, "Dose"),
                React.createElement(Input, { id: "med-dose-edit", placeholder: "e.g., 50mg", value: dose, onChange: e => setDose(e.target.value) })
            ),
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "med-time-edit" }, "Time Taken"),
                React.createElement(Input, { type: "datetime-local", id: "med-time-edit", value: timestamp, onChange: e => setTimestamp(e.target.value) })
            )
        ),
        React.createElement('div', { className: "mt-6 flex justify-end space-x-2" },
            React.createElement(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
            React.createElement(Button, { onClick: handleSave }, "Save Changes")
        )
    );
};


const CheckinEditModal = ({ isOpen, onClose, log, triggers, onSave }) => {
    const [values, setValues] = React.useState({});

    React.useEffect(() => {
        if (isOpen) {
            setValues(log.values || {});
        }
    }, [isOpen, log]);

    const handleToggle = (triggerId) => {
        setValues(prev => ({...prev, [triggerId]: !prev[triggerId]}));
    };

    const handleSave = () => {
        onSave({ ...log, values });
    };
    
    const logDate = safeFormatDateTime(log.date, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }, log.date);

    return React.createElement(Modal, { isOpen: isOpen, onClose: onClose, title: `Edit Check-in for ${logDate}` },
        React.createElement('div', { className: "flex flex-wrap gap-2" },
            triggers.map(trigger => React.createElement(Chip, { key: trigger.id, selected: values[trigger.id], onClick: () => handleToggle(trigger.id) }, trigger.name))
        ),
        React.createElement('div', { className: "mt-6 flex justify-end gap-2" },
            React.createElement(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
            React.createElement(Button, { onClick: handleSave }, "Save Changes")
        )
    );
};

const CheckinAddModal = ({ isOpen, onClose, triggers, onSave, triggerLogs }) => {
    const [date, setDate] = React.useState('');
    const [values, setValues] = React.useState({});
    const [warning, setWarning] = React.useState('');

    React.useEffect(() => {
        if (isOpen) {
            // Default to yesterday
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const initialDate = yesterday.toISOString().split('T')[0];
            setDate(initialDate);
            setValues({});
            setWarning('');
        }
    }, [isOpen]);

    const handleDateChange = (newDate) => {
        setDate(newDate);
        const existingLog = triggerLogs.find(log => log.date === newDate);
        if (existingLog) {
            setValues(existingLog.values || {});
            setWarning('A log for this date already exists. Saving will overwrite it.');
        } else {
            setValues({});
            setWarning('');
        }
    };

    const handleToggle = (triggerId) => {
        setValues(prev => ({ ...prev, [triggerId]: !prev[triggerId] }));
    };

    const handleSave = () => {
        if (!date) {
            alert('Please select a date.');
            return;
        }
        onSave({ date, values });
        onClose();
    };

    return React.createElement(Modal, { isOpen: isOpen, onClose: onClose, title: "Add Daily Check-in" },
        React.createElement('div', { className: "space-y-4" },
            React.createElement('div', null,
                React.createElement(Label, { htmlFor: "checkin-date" }, "Date"),
                React.createElement(Input,
                    {
                        type: "date",
                        id: "checkin-date",
                        value: date,
                        onChange: e => handleDateChange(e.target.value),
                        max: new Date().toISOString().split('T')[0] // Can't log for future
                    }
                ),
                warning && React.createElement('p', { className: "text-xs text-dark-warning mt-1" }, warning)
            ),
            React.createElement('div', null,
                React.createElement(Label, null, "Triggers"),
                React.createElement('div', { className: "flex flex-wrap gap-2" },
                    triggers.map(trigger => React.createElement(Chip, { key: trigger.id, selected: !!values[trigger.id], onClick: () => handleToggle(trigger.id) }, trigger.name))
                )
            )
        ),
        React.createElement('div', { className: "mt-6 flex justify-end gap-2" },
            React.createElement(Button, { variant: "secondary", onClick: onClose }, "Cancel"),
            React.createElement(Button, { onClick: handleSave }, "Save Check-in")
        )
    );
};

const AttackLog = ({ attacks, updateAttack, deleteAttack, symptoms, setSymptoms }) => {
    const [editingAttack, setEditingAttack] = React.useState(null);
    const [currentPage, setCurrentPage] = React.useState(1);
    const ITEMS_PER_PAGE = 10;

    const totalPages = Math.ceil(attacks.length / ITEMS_PER_PAGE);
    const paginatedAttacks = attacks.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    React.useEffect(() => {
        // Reset to page 1 if the attacks data changes in a way that reduces total pages
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [attacks, currentPage, totalPages]);


    return React.createElement(Card, { title: "Migraine Attack History" },
        React.createElement('div', { className: "space-y-4" },
            paginatedAttacks.length > 0 ? paginatedAttacks.map(attack => (
                React.createElement('div', { key: attack.id, className: "p-4 bg-dark-bg rounded-lg" },
                    React.createElement('div', { className: "flex justify-between items-start gap-4" },
                        React.createElement('div', { className: 'flex-grow' },
                            React.createElement('p', { className: "font-semibold text-dark-text-primary" }, safeFormatDateTime(attack.startTime)),
                            React.createElement('p', { className: "text-sm text-dark-text-secondary" }, `Severity: ${attack.severity}/10`),
                            attack.symptoms.length > 0 && React.createElement('div', { className: "mt-2" },
                                React.createElement('p', { className: "text-xs font-medium text-dark-text-secondary mb-1" }, "Symptoms:"),
                                React.createElement('div', { className: "flex flex-wrap gap-1" },
                                    attack.symptoms.map(symptom => (
                                        React.createElement(Chip, { key: symptom, className: "text-xs px-2 py-0.5 cursor-default" }, symptom)
                                    ))
                                )
                            ),
                            attack.notes && React.createElement('p', { className: "text-xs text-dark-text-secondary mt-2 italic" }, `Notes: "${attack.notes}"`)
                        ),
                        React.createElement('div', { className: "flex space-x-2 flex-shrink-0" },
                            React.createElement(Button, { variant: "secondary", onClick: () => setEditingAttack(attack) }, "Edit"),
                            React.createElement(Button, { variant: "danger", onClick: () => window.confirm('Are you sure?') && deleteAttack(attack.id) }, React.createElement(TrashIcon))
                        )
                    )
                )
            )) : (
                React.createElement('p', { className: "text-dark-text-secondary text-center py-4" }, "No attacks logged yet.")
            )
        ),

        totalPages > 1 && React.createElement('div', { className: "mt-6 flex justify-between items-center text-sm" },
            React.createElement(Button, { variant: "secondary", onClick: () => setCurrentPage(p => Math.max(1, p - 1)), disabled: currentPage === 1 },
                "Previous"
            ),
            React.createElement('span', { className: "text-dark-text-secondary" },
                `Page ${currentPage} of ${totalPages}`
            ),
            React.createElement(Button, { variant: "secondary", onClick: () => setCurrentPage(p => Math.min(totalPages, p + 1)), disabled: currentPage === totalPages },
                "Next"
            )
        ),
         editingAttack && React.createElement(AttackLogModal, 
            { 
                isOpen: !!editingAttack, 
                onClose: () => setEditingAttack(null), 
                onSave: (updated) => {
                    updateAttack(updated);
                    setEditingAttack(null);
                },
                attack: editingAttack,
                symptoms: symptoms,
                setSymptoms: setSymptoms
            }
         )
    );
};

const MedicationManager = ({ medications, setMedications, medicationIntakes, updateMedicationIntake, deleteMedicationIntake }) => {
    const [isMedModalOpen, setIsMedModalOpen] = React.useState(false);
    const [editingMed, setEditingMed] = React.useState(null);
    const [isEditIntakeModalOpen, setIsEditIntakeModalOpen] = React.useState(false);
    const [editingIntake, setEditingIntake] = React.useState(null);
    const [currentPage, setCurrentPage] = React.useState(1);
    const ITEMS_PER_PAGE = 10;

    const totalPages = Math.ceil(medicationIntakes.length / ITEMS_PER_PAGE);
    const paginatedIntakes = medicationIntakes.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );
     React.useEffect(() => {
        if (currentPage > totalPages && totalPages > 0) {
            setCurrentPage(totalPages);
        } else if (totalPages === 0) {
            setCurrentPage(1);
        }
    }, [medicationIntakes.length, currentPage, totalPages]);

    const MED_TYPE_DISPLAY = {
        [MedicationType.Abortive]: 'Abortive',
        [MedicationType.Preventive]: 'Preventive',
        [MedicationType.CGRPInhibitor]: 'CGRP Inhibitor'
    };

    const handleSaveMedication = (med) => {
        if (med.id) { // Editing
            setMedications(prev => prev.map(m => m.id === med.id ? med : m));
        } else { // Adding
            setMedications(prev => [...prev, { ...med, id: `med-${Date.now()}` }]);
        }
        setIsMedModalOpen(false);
        setEditingMed(null);
    }
    
    const handleDeleteMedication = (medId) => {
        if (window.confirm("Are you sure you want to delete this medication? This cannot be undone.")) {
            setMedications(prev => prev.filter(m => m.id !== medId));
        }
    }

    const openIntakeEditor = (intake) => {
        setEditingIntake(intake);
        setIsEditIntakeModalOpen(true);
    };

    const closeIntakeEditor = () => {
        setEditingIntake(null);
        setIsEditIntakeModalOpen(false);
    };

    const handleSaveIntake = (updatedIntake) => {
        updateMedicationIntake(updatedIntake);
        closeIntakeEditor();
    };

    const handleDeleteIntake = (intakeId) => {
        if (window.confirm("Are you sure you want to delete this intake log? This action cannot be undone.")) {
            deleteMedicationIntake(intakeId);
        }
    };
    
    return React.createElement('div', { className: "grid grid-cols-1 md:grid-cols-2 gap-6" },
        React.createElement(Card, { title: "Manage Medications" },
            React.createElement('ul', { className: "space-y-2 mb-4" },
            medications.map(med => (
                React.createElement('li', { key: med.id, className: "flex justify-between items-center p-3 bg-dark-bg rounded" },
                    React.createElement('div', null,
                        React.createElement('span', { className: "font-semibold" }, med.name),
                        React.createElement('span', { className: "text-xs text-dark-text-secondary ml-2" }, `(${MED_TYPE_DISPLAY[med.type] || med.type})`),
                        med.type === MedicationType.Preventive && med.reminderEnabled && med.reminderTimes && (
                            React.createElement('div', { className: "flex items-center text-xs text-dark-accent mt-1" },
                                React.createElement(BellIcon), React.createElement('span', { className: "ml-1" }, `Reminders at ${med.reminderTimes.join(', ')}`)
                            )
                        )
                    ),
                    React.createElement('div', { className: 'flex gap-2' },
                       React.createElement(Button, { variant: "secondary", onClick: () => { setEditingMed(med); setIsMedModalOpen(true); } }, "Edit"),
                       React.createElement(Button, { variant: "danger", onClick: () => handleDeleteMedication(med.id) }, React.createElement(TrashIcon))
                    )
                )
            ))
            ),
            React.createElement(Button, { onClick: () => { setEditingMed(null); setIsMedModalOpen(true); } }, React.createElement(PlusIcon), " Add Medication")
        ),
        React.createElement(Card, { title: "Recent Medication Intakes" },
             React.createElement('div', { className: "space-y-3" },
                paginatedIntakes.length > 0 ? paginatedIntakes.map(intake => {
                    const med = medications.find(m => m.id === intake.medicationId);
                    return (
                        React.createElement('div', { key: intake.id, className: "text-sm p-2 bg-dark-bg rounded" },
                            React.createElement('div', { className: "flex justify-between items-center gap-2" },
                                React.createElement('div', { className: "flex-grow" },
                                    React.createElement('p', { className: "font-semibold" }, `${med?.name || 'Unknown'} - ${intake.dose}`),
                                    React.createElement('p', { className: "text-dark-text-secondary" }, safeFormatDateTime(intake.timestamp))
                                ),
                                React.createElement('div', { className: "flex gap-2 flex-shrink-0" },
                                    React.createElement(Button, { variant: "secondary", onClick: () => openIntakeEditor(intake) }, "Edit"),
                                    React.createElement(Button, { variant: "danger", onClick: () => handleDeleteIntake(intake.id) }, React.createElement(TrashIcon))
                                )
                            )
                        )
                    )
                }) : (
                    React.createElement('p', { className: "text-dark-text-secondary text-center py-4" }, "No medication intakes logged.")
                )
            ),
             totalPages > 1 && (
                React.createElement('div', { className: "mt-6 flex justify-between items-center text-sm" },
                    React.createElement(Button, { variant: "secondary", onClick: () => setCurrentPage(p => Math.max(1, p - 1)), disabled: currentPage === 1 },
                        "Previous"
                    ),
                    React.createElement('span', { className: "text-dark-text-secondary" },
                        `Page ${currentPage} of ${totalPages}`
                    ),
                    React.createElement(Button, { variant: "secondary", onClick: () => setCurrentPage(p => Math.min(totalPages, p + 1)), disabled: currentPage === totalPages },
                        "Next"
                    )
                )
            )
        ),
         React.createElement(MedicationModal, 
            {
                isOpen: isMedModalOpen,
                onClose: () => { setIsMedModalOpen(false); setEditingMed(null); },
                onSave: handleSaveMedication,
                medication: editingMed
            }
        ),
        editingIntake && React.createElement(MedicationIntakeEditModal, 
            {
                isOpen: isEditIntakeModalOpen,
                onClose: closeIntakeEditor,
                onSave: handleSaveIntake,
                intake: editingIntake,
                medications: medications
            }
        )
    )
}

const TriggerManager = ({ triggers, setTriggers }) => {
    const [newTriggerName, setNewTriggerName] = React.useState('');
    
    const handleAddTrigger = () => {
        if (newTriggerName && !triggers.some(t => t.name.toLowerCase() === newTriggerName.toLowerCase())) {
            const newTrigger = {
                id: `trigger-${Date.now()}-${newTriggerName.toLowerCase().replace(/\s/g, '-')}`,
                name: newTriggerName,
            };
            setTriggers(prev => [...prev, newTrigger]);
            setNewTriggerName('');
        }
    };
    
    const handleDeleteTrigger = (triggerId) => {
        setTriggers(prev => prev.filter(t => t.id !== triggerId));
    };

    return React.createElement(Card, { title: "Manage Triggers" },
        React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4" }, "Add or remove potential triggers to track in your daily check-in."),
        React.createElement('div', { className: "space-y-2 mb-6" },
            triggers.map(t => (
                React.createElement('div', { key: t.id, className: "flex justify-between items-center p-3 bg-dark-bg rounded-md" },
                    React.createElement('span', { className: "font-semibold" }, t.name),
                    React.createElement(Button, { variant: "danger", onClick: () => handleDeleteTrigger(t.id) }, React.createElement(TrashIcon))
                )
            ))
        ),
         React.createElement('div', { className: "flex items-center gap-2 mt-4" },
            React.createElement(Input, 
                {
                    type: "text",
                    placeholder: "New trigger name...",
                    value: newTriggerName,
                    onChange: (e) => setNewTriggerName(e.target.value),
                    onKeyDown: e => e.key === 'Enter' && handleAddTrigger()
                }
            ),
            React.createElement(Button, { onClick: handleAddTrigger }, "Add Trigger")
        )
    )
}

const SymptomManager = ({ symptoms, setSymptoms }) => {
    const [newSymptomName, setNewSymptomName] = React.useState('');
    
    const handleAddSymptom = () => {
        if (newSymptomName && !symptoms.some(s => s.toLowerCase() === newSymptomName.toLowerCase())) {
            setSymptoms(prev => [...prev, newSymptomName]);
            setNewSymptomName('');
        }
    };
    
    const handleDeleteSymptom = (symptomToDelete) => {
        setSymptoms(prev => prev.filter(s => s !== symptomToDelete));
    };

    return React.createElement(Card, { title: "Manage Symptoms" },
        React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4" }, "Add or remove symptoms to select from when logging an attack."),
        React.createElement('div', { className: "space-y-2 mb-6" },
            symptoms.map(symptom => (
                React.createElement('div', { key: symptom, className: "flex justify-between items-center p-3 bg-dark-bg rounded-md" },
                    React.createElement('span', { className: "font-semibold" }, symptom),
                    React.createElement(Button, { variant: "danger", onClick: () => handleDeleteSymptom(symptom) }, React.createElement(TrashIcon))
                )
            ))
        ),
         React.createElement('div', { className: "flex items-center gap-2 mt-4" },
            React.createElement(Input, 
                {
                    type: "text",
                    placeholder: "New symptom name...",
                    value: newSymptomName,
                    onChange: (e) => setNewSymptomName(e.target.value),
                    onKeyDown: e => e.key === 'Enter' && handleAddSymptom()
                }
            ),
            React.createElement(Button, { onClick: handleAddSymptom }, "Add Symptom")
        )
    )
}

const CheckinManager = ({ triggerLogs, triggers, upsertTriggerLog }) => {
    const [editingLog, setEditingLog] = React.useState(null);
    const [isAddModalOpen, setIsAddModalOpen] = React.useState(false);
    const [currentPage, setCurrentPage] = React.useState(1);
    const ITEMS_PER_PAGE = 15;

    const sortedLogs = React.useMemo(() => {
        try {
            return [...triggerLogs].sort((a,b) => {
                const timeA = a?.date ? new Date(a.date).getTime() : 0;
                const timeB = b?.date ? new Date(b.date).getTime() : 0;
                if(isNaN(timeA) || isNaN(timeB)) return 0;
                return timeB - timeA;
            });
        } catch (e) {
            console.error("Failed to sort trigger logs:", e);
            return triggerLogs;
        }
    }, [triggerLogs]);
    
    const totalPages = Math.ceil(sortedLogs.length / ITEMS_PER_PAGE);
    const paginatedLogs = sortedLogs.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );
     React.useEffect(() => {
        if (currentPage > totalPages && totalPages > 0) {
            setCurrentPage(totalPages);
        } else if (totalPages === 0) {
            setCurrentPage(1);
        }
    }, [sortedLogs.length, currentPage, totalPages]);


    return React.createElement(Card, { title: "Daily Check-in History" },
        React.createElement('div', { className: "space-y-3" },
            paginatedLogs.length > 0 ? paginatedLogs.map(log => {
                const loggedTriggers = log.values ? triggers.filter(t => log.values[t.id]) : [];
                return React.createElement('div', { key: log.date, className: "p-3 bg-dark-bg rounded-md flex justify-between items-center" },
                    React.createElement('div', null,
                        React.createElement('p', { className: "font-semibold" }, safeFormatDateTime(log.date, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }, log.date)),
                        React.createElement('div', { className: "flex flex-wrap gap-1 mt-1" },
                            loggedTriggers.length > 0
                                ? loggedTriggers.map(t => (
                                    React.createElement(Chip, { key: t.id, selected: true, className: "text-xs px-2 py-0.5 cursor-default" }, t.name)
                                ))
                                : React.createElement('p', { className: "text-xs text-dark-text-secondary" }, "No triggers logged.")
                        )
                    ),
                    React.createElement(Button, { variant: "secondary", onClick: () => setEditingLog(log) }, "Edit")
                );
            }) : (
                 React.createElement('p', { className: "text-dark-text-secondary text-center py-4" }, "No check-ins logged yet.")
            )
        ),

        totalPages > 1 && React.createElement('div', { className: "mt-6 flex justify-between items-center text-sm" },
            React.createElement(Button, { variant: "secondary", onClick: () => setCurrentPage(p => Math.max(1, p - 1)), disabled: currentPage === 1 }, "Previous"),
            React.createElement('span', { className: "text-dark-text-secondary" }, `Page ${currentPage} of ${totalPages}`),
            React.createElement(Button, { variant: "secondary", onClick: () => setCurrentPage(p => Math.min(totalPages, p + 1)), disabled: currentPage === totalPages }, "Next")
        ),


        React.createElement('div', { className: "mt-6" },
            React.createElement(Button, { onClick: () => setIsAddModalOpen(true) }, React.createElement(PlusIcon), " Add Past Check-in")
        ),

        editingLog && React.createElement(CheckinEditModal, 
            {
                isOpen: !!editingLog,
                onClose: () => setEditingLog(null),
                log: editingLog,
                triggers: triggers,
                onSave: (updatedLog) => {
                    upsertTriggerLog(updatedLog);
                    setEditingLog(null);
                }
            }
        ),
        isAddModalOpen && React.createElement(CheckinAddModal,
            {
                isOpen: isAddModalOpen,
                onClose: () => setIsAddModalOpen(false),
                triggers: triggers,
                triggerLogs: triggerLogs,
                onSave: (newLog) => {
                    upsertTriggerLog(newLog);
                    setIsAddModalOpen(false);
                }
            }
        )
    );
};

const DataManager = ({ appData, setAppData }) => {
    const fileInputRef = React.useRef(null);

    const handleExport = () => {
        try {
            const dataStr = JSON.stringify(appData, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(dataBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `migraine_tracker_backup_${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            alert('Data exported successfully!');
        } catch (error) {
            console.error('Export failed:', error);
            alert('Failed to export data.');
        }
    };

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!window.confirm("Are you sure you want to import this file? This will overwrite all your current data.")) {
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = e.target?.result;
                if (typeof text !== 'string') throw new Error("File is not valid text");
                const data = JSON.parse(text);
                // Basic validation
                if (data && typeof data === 'object' && Array.isArray(data.attacks)) {
                    setAppData(data);
                    alert('Data imported successfully! The app will now reload.');
                    window.location.reload();
                } else {
                    throw new Error("Invalid data format");
                }
            } catch (error) {
                console.error("Import failed:", error);
                alert("Failed to import data. The file may be corrupt or in the wrong format.");
            }
        };
        reader.readAsText(file);
    };

    return React.createElement(Card, { title: "Data Management" },
        React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4" }, "All your data is stored locally in your browser. You can export it to a file as a backup or to move to another device."),
        React.createElement('div', { className: "flex gap-4" },
            React.createElement(Button, { onClick: handleExport }, "Export All Data"),
            React.createElement(Button, { variant: "secondary", onClick: handleImportClick }, "Import Data"),
            React.createElement('input', { type: "file", ref: fileInputRef, onChange: handleFileChange, className: "hidden", accept: ".json" })
        ),
        React.createElement('div', { className: "mt-6 p-3 bg-dark-warning/10 border border-dark-warning/30 rounded-lg" },
            React.createElement('p', { className: "font-semibold text-dark-warning" }, "Warning"),
            React.createElement('p', { className: "text-sm text-dark-text-secondary" }, "Importing data will completely replace your existing data. Please make sure you have a backup if needed.")
        )
    );
};

const AppSettings = ({ checkinReminderEnabled, setCheckinReminderEnabled, checkinReminderTime, setCheckinReminderTime, ongoingAttackReminderEnabled, setOngoingAttackReminderEnabled, ongoingAttackReminderFrequency, setOngoingAttackReminderFrequency }) => {
    const isNotificationApiSupported = typeof Notification !== 'undefined';
    const [permission, setPermission] = React.useState(isNotificationApiSupported ? Notification.permission : 'denied');

    const requestPermission = () => {
        if (isNotificationApiSupported && Notification.permission === 'default') {
            Notification.requestPermission().then(newPermission => {
                setPermission(newPermission);
            });
        }
    };

    React.useEffect(() => {
        if (!isNotificationApiSupported) return;

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                setPermission(Notification.permission);
            }
        };
        
        document.addEventListener('visibilitychange', handleVisibilityChange);
        
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
    }, [isNotificationApiSupported]);

    const renderPermissionStatus = () => {
        if (!isNotificationApiSupported) {
            return React.createElement('p', { className: "text-dark-text-secondary" }, "Notifications are not supported by your browser.");
        }
        
        switch (permission) {
            case 'granted':
                return React.createElement('p', { className: "text-dark-success" }, "Enabled. You will receive medication reminders.");
            case 'denied':
                return React.createElement('p', { className: "text-dark-danger" }, "Disabled. To receive reminders, please enable notifications for this app in your device's settings.");
            default:
                return React.createElement('p', { className: "text-dark-text-secondary" }, "Not configured. Click the button to enable reminders.");
        }
    };

    return React.createElement(Card, { title: "App Settings" },
        React.createElement('div', { className: "space-y-6 divide-y divide-dark-border" },
            React.createElement('div', { className: "pt-6 first:pt-0" },
                React.createElement('h4', { className: "font-semibold text-dark-text-primary" }, "Notification Permissions"),
                React.createElement('p', { className: "text-sm text-dark-text-secondary mb-2" },
                    "Migraine Tracker can send you notifications for your preventive medication reminders. This requires your permission."
                ),
                React.createElement('div', { className: "p-4 bg-dark-bg rounded-lg flex items-center justify-between flex-wrap gap-4" },
                    React.createElement('div', null,
                        React.createElement('p', { className: "font-medium" }, "Status"),
                        renderPermissionStatus()
                    ),
                    isNotificationApiSupported && permission === 'default' && (
                        React.createElement(Button, { onClick: requestPermission }, "Enable Notifications")
                    )
                )
            ),
            React.createElement('div', { className: "pt-6 first:pt-0" },
                React.createElement('h4', { className: "font-semibold text-dark-text-primary" }, "Daily Check-in Reminder"),
                React.createElement('p', { className: "text-sm text-dark-text-secondary mb-2" },
                    "Enable a daily notification to remind you to complete your check-in. This requires notification permissions to be granted."
                ),
                React.createElement('div', { className: "p-4 bg-dark-bg rounded-lg space-y-4" },
                    React.createElement('div', { className: "flex items-center space-x-2" },
                        React.createElement('input',
                            {
                                type: "checkbox",
                                id: "checkin-reminder",
                                checked: checkinReminderEnabled,
                                onChange: e => setCheckinReminderEnabled(e.target.checked),
                                className: "h-4 w-4 rounded border-dark-border text-dark-primary focus:ring-dark-primary"
                            }
                        ),
                        React.createElement(Label, { htmlFor: "checkin-reminder", className: "mb-0" }, "Enable daily check-in reminder")
                    ),
                    checkinReminderEnabled && (
                        React.createElement('div', null,
                            React.createElement(Label, { htmlFor: "checkin-time" }, "Reminder Time"),
                            React.createElement(Input,
                                {
                                    type: "time",
                                    id: "checkin-time",
                                    value: checkinReminderTime,
                                    onChange: e => setCheckinReminderTime(e.target.value),
                                    className: "max-w-xs"
                                }
                            )
                        )
                    )
                )
            ),
            React.createElement('div', { className: "pt-6 first:pt-0" },
                React.createElement('h4', { className: "font-semibold text-dark-text-primary" }, "Ongoing Attack Reminder"),
                React.createElement('p', { className: "text-sm text-dark-text-secondary mb-2" },
                    "Receive periodic notifications while a migraine attack is active to remind you to check in. This requires notification permissions to be granted."
                ),
                React.createElement('div', { className: "p-4 bg-dark-bg rounded-lg space-y-4" },
                    React.createElement('div', { className: "flex items-center space-x-2" },
                        React.createElement('input',
                            {
                                type: "checkbox",
                                id: "ongoing-attack-reminder",
                                checked: ongoingAttackReminderEnabled,
                                onChange: e => setOngoingAttackReminderEnabled(e.target.checked),
                                className: "h-4 w-4 rounded border-dark-border text-dark-primary focus:ring-dark-primary"
                            }
                        ),
                        React.createElement(Label, { htmlFor: "ongoing-attack-reminder", className: "mb-0" }, "Enable ongoing attack reminders")
                    ),
                    ongoingAttackReminderEnabled && (
                        React.createElement('div', null,
                            React.createElement(Label, { htmlFor: "ongoing-attack-frequency" }, "Reminder Frequency (hours)"),
                            React.createElement(Input,
                                {
                                    type: "number",
                                    id: "ongoing-attack-frequency",
                                    value: ongoingAttackReminderFrequency,
                                    onChange: e => {
                                        const value = parseInt(e.target.value, 10);
                                        if (value > 0) {
                                            setOngoingAttackReminderFrequency(value);
                                        }
                                    },
                                    min: "1",
                                    className: "max-w-xs"
                                }
                            )
                        )
                    )
                )
            )
        )
    );
};

const LogAndSettings = (props) => {
    const [activeTab, setActiveTab] = React.useState('attacks');

    return React.createElement('div', { className: "space-y-6" },
         React.createElement('h2', { className: "text-3xl font-bold text-dark-text-primary" }, "Log & Settings"),
        React.createElement('div', { className: "border-b border-dark-border" },
            React.createElement('nav', { className: "-mb-px flex space-x-6 flex-wrap" },
                React.createElement(TabButton, { active: activeTab === 'attacks', onClick: () => setActiveTab('attacks') }, "Attack Log"),
                React.createElement(TabButton, { active: activeTab === 'meds', onClick: () => setActiveTab('meds') }, "Medications"),
                React.createElement(TabButton, { active: activeTab === 'triggers', onClick: () => setActiveTab('triggers') }, "Triggers"),
                React.createElement(TabButton, { active: activeTab === 'symptoms', onClick: () => setActiveTab('symptoms') }, "Symptoms"),
                React.createElement(TabButton, { active: activeTab === 'checkins', onClick: () => setActiveTab('checkins') }, "Daily Check-ins"),
                React.createElement(TabButton, { active: activeTab === 'data', onClick: () => setActiveTab('data') }, "Data Management"),
                React.createElement(TabButton, { active: activeTab === 'settings', onClick: () => setActiveTab('settings') }, "App Settings")
            )
        ),
        React.createElement('div', null,
            activeTab === 'attacks' && React.createElement(AttackLog, props),
            activeTab === 'meds' && React.createElement(MedicationManager, props),
            activeTab === 'triggers' && React.createElement(TriggerManager, props),
            activeTab === 'symptoms' && React.createElement(SymptomManager, props),
            activeTab === 'checkins' && React.createElement(CheckinManager, props),
            activeTab === 'data' && React.createElement(DataManager, props),
            activeTab === 'settings' && React.createElement(AppSettings, 
                {
                    checkinReminderEnabled: props.checkinReminderEnabled,
                    setCheckinReminderEnabled: props.setCheckinReminderEnabled,
                    checkinReminderTime: props.checkinReminderTime,
                    setCheckinReminderTime: props.setCheckinReminderTime,
                    ongoingAttackReminderEnabled: props.ongoingAttackReminderEnabled,
                    setOngoingAttackReminderEnabled: props.setOngoingAttackReminderEnabled,
                    ongoingAttackReminderFrequency: props.ongoingAttackReminderFrequency,
                    setOngoingAttackReminderFrequency: props.setOngoingAttackReminderFrequency
                }
            )
        )
    );
};

export default LogAndSettings;