

import * as React from 'react';
import { MigraineAttack, Medication, MedicationIntake, Trigger, MOHRule, MedicationType, TriggerLog, MOHCategory } from '../types';
import { Card, Button, Modal, Label, Input, Select, Textarea, TrashIcon, PlusIcon, TabButton, Chip, BellIcon } from './ui';
import AttackLogModal from './AttackLogModal';
import { safeFormatDateTime, safeToDateTimeLocal } from '../services/utils';
import { MOH_CATEGORIES } from '../constants';

type AppData = {
    attacks: MigraineAttack[];
    medications: Medication[];
    medicationIntakes: MedicationIntake[];
    triggers: Trigger[];
    symptoms?: string[];
    triggerLogs: any[];
    mohRules: MOHRule[];
    checkinReminderEnabled?: boolean;
    checkinReminderTime?: string;
    ongoingAttackReminderEnabled?: boolean;
    ongoingAttackReminderFrequency?: number;
};

interface LogAndSettingsProps {
    attacks: MigraineAttack[];
    updateAttack: (attack: MigraineAttack) => void;
    deleteAttack: (attackId: string) => void;
    medications: Medication[];
    setMedications: React.Dispatch<React.SetStateAction<Medication[]>>;
    medicationIntakes: MedicationIntake[];
    addMedicationIntake: (intake: MedicationIntake) => void;
    updateMedicationIntake: (intake: MedicationIntake) => void;
    deleteMedicationIntake: (intakeId: string) => void;
    triggers: Trigger[];
    setTriggers: React.Dispatch<React.SetStateAction<Trigger[]>>;
    symptoms: string[];
    setSymptoms: React.Dispatch<React.SetStateAction<string[]>>;
    triggerLogs: TriggerLog[];
    upsertTriggerLog: (log: TriggerLog) => void;
    mohRules: MOHRule[];
    setMohRules: React.Dispatch<React.SetStateAction<MOHRule[]>>;
    checkinReminderEnabled: boolean;
    setCheckinReminderEnabled: React.Dispatch<React.SetStateAction<boolean>>;
    checkinReminderTime: string;
    setCheckinReminderTime: React.Dispatch<React.SetStateAction<string>>;
    ongoingAttackReminderEnabled: boolean;
    setOngoingAttackReminderEnabled: React.Dispatch<React.SetStateAction<boolean>>;
    ongoingAttackReminderFrequency: number;
    setOngoingAttackReminderFrequency: React.Dispatch<React.SetStateAction<number>>;
    appData: AppData;
    setAppData: (data: AppData) => void;
}

type Tab = 'attacks' | 'meds' | 'triggers' | 'symptoms' | 'checkins' | 'data' | 'settings';

interface MedicationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (medication: Medication) => void;
    medication: Medication | null;
}
const MedicationModal = ({ isOpen, onClose, onSave, medication }: MedicationModalProps) => {
    const [name, setName] = React.useState('');
    const [type, setType] = React.useState<MedicationType>(MedicationType.Abortive);
    const [dose, setDose] = React.useState('');
    const [reminderEnabled, setReminderEnabled] = React.useState(false);
    const [reminderTimes, setReminderTimes] = React.useState<string[]>(['08:00']);
    const [mohCategories, setMohCategories] = React.useState<MOHCategory[]>([]);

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
    
    const handleTimeChange = (index: number, value: string) => {
        setReminderTimes(prev => {
            const newTimes = [...prev];
            newTimes[index] = value;
            return newTimes;
        });
    };

    const handleAddTime = () => {
        setReminderTimes(prev => [...prev, '']);
    };

    const handleRemoveTime = (index: number) => {
        if (reminderTimes.length > 1) {
            setReminderTimes(prev => prev.filter((_, i) => i !== index));
        }
    };

    const handleCategoryToggle = (category: MOHCategory) => {
        setMohCategories(prev => 
            prev.includes(category) 
                ? prev.filter(c => c !== category)
                : [...prev, category]
        );
    };
    
    const handleReminderToggle = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={medication ? "Edit Medication" : "Add Medication"}>
            <div className="space-y-4">
                <div>
                    <Label htmlFor="medName">Name</Label>
                    <Input id="medName" value={name} onChange={e => setName(e.target.value)} />
                </div>
                <div>
                    <Label htmlFor="medDose">Dose (e.g., 50mg)</Label>
                    <Input id="medDose" value={dose} onChange={e => setDose(e.target.value)} />
                </div>
                <div>
                    <Label htmlFor="medType">Type</Label>
                    <Select id="medType" value={type} onChange={e => setType(e.target.value as MedicationType)}>
                        <option value={MedicationType.Abortive}>Abortive</option>
                        <option value={MedicationType.Preventive}>Preventive</option>
                        <option value={MedicationType.CGRPInhibitor}>CGRP Inhibitor</option>
                    </Select>
                </div>

                {type === MedicationType.Abortive && (
                    <div className="space-y-2 pt-4 mt-4 border-t border-dark-border">
                        <Label>Medication Overuse Category</Label>
                        <p className="text-xs text-dark-text-secondary mb-2">Select all categories that apply for MOH tracking. For medications like Excedrin (e.g., aspirin, acetaminophen, caffeine), select 'Combination Analgesics with Caffeine'.</p>
                        <div className="flex flex-wrap gap-2">
                            {MOH_CATEGORIES.map(category => (
                                <Chip
                                    key={category}
                                    selected={mohCategories.includes(category)}
                                    onClick={() => handleCategoryToggle(category)}
                                >
                                    {category}
                                </Chip>
                            ))}
                        </div>
                    </div>
                )}
                
                {type === MedicationType.Preventive && (
                    <div className="space-y-4 pt-4 mt-4 border-t border-dark-border">
                        <div className="flex items-center space-x-2">
                            <input type="checkbox" id="reminder" checked={reminderEnabled} onChange={handleReminderToggle} className="h-4 w-4 rounded border-dark-border text-dark-primary focus:ring-dark-primary" />
                            <Label htmlFor="reminder" className="mb-0">Enable daily reminder(s)?</Label>
                        </div>
                        {reminderEnabled && (
                             <div className="space-y-2">
                                <Label>Reminder Times</Label>
                                {reminderTimes.map((time, index) => (
                                    <div key={index} className="flex items-center gap-2">
                                        <Input
                                            type="time"
                                            value={time}
                                            onChange={e => handleTimeChange(index, e.target.value)}
                                            className="flex-grow"
                                        />
                                        <Button
                                            variant="danger"
                                            onClick={() => handleRemoveTime(index)}
                                            disabled={reminderTimes.length <= 1}
                                            className={`p-2 ${reminderTimes.length <= 1 ? 'cursor-not-allowed opacity-50' : ''}`}
                                            aria-label="Remove time"
                                        >
                                            <TrashIcon />
                                        </Button>
                                    </div>
                                ))}
                                <Button variant="secondary" onClick={handleAddTime} className="mt-2 text-sm w-full">
                                    <PlusIcon /> Add another time
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>
            <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button onClick={handleSave}>Save</Button>
            </div>
        </Modal>
    );
};

interface MedicationIntakeEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (intake: MedicationIntake) => void;
    intake: MedicationIntake | null;
    medications: Medication[];
}

const MedicationIntakeEditModal = ({ isOpen, onClose, onSave, intake, medications }: MedicationIntakeEditModalProps) => {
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

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Edit Medication Intake">
            <div className="space-y-4">
                <div>
                    <Label htmlFor="med-select-edit">Medication</Label>
                    <Select 
                        id="med-select-edit" 
                        value={medicationId} 
                        onChange={e => {
                            const newMedId = e.target.value;
                            setMedicationId(newMedId);
                            const selectedMed = medications.find(m => m.id === newMedId);
                            setDose(selectedMed?.dose || '');
                        }}
                    >
                        {medications.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </Select>
                </div>
                <div>
                    <Label htmlFor="med-dose-edit">Dose</Label>
                    <Input id="med-dose-edit" placeholder="e.g., 50mg" value={dose} onChange={e => setDose(e.target.value)} />
                </div>
                <div>
                    <Label htmlFor="med-time-edit">Time Taken</Label>
                    <Input type="datetime-local" id="med-time-edit" value={timestamp} onChange={e => setTimestamp(e.target.value)} />
                </div>
            </div>
            <div className="mt-6 flex justify-end space-x-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button onClick={handleSave}>Save Changes</Button>
            </div>
        </Modal>
    );
};


interface CheckinEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    log: TriggerLog;
    triggers: Trigger[];
    onSave: (log: TriggerLog) => void;
}

const CheckinEditModal = ({ isOpen, onClose, log, triggers, onSave }: CheckinEditModalProps) => {
    const [values, setValues] = React.useState<{[key: string]: boolean}>({});

    React.useEffect(() => {
        if (isOpen) {
            setValues(log.values || {});
        }
    }, [isOpen, log]);

    const handleToggle = (triggerId: string) => {
        setValues(prev => ({...prev, [triggerId]: !prev[triggerId]}));
    };

    const handleSave = () => {
        onSave({ ...log, values });
    };
    
    const logDate = safeFormatDateTime(log.date, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }, log.date);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={`Edit Check-in for ${logDate}`}>
            <div className="flex flex-wrap gap-2">
                {triggers.map(trigger => (
                    <Chip key={trigger.id} selected={values[trigger.id]} onClick={() => handleToggle(trigger.id)}>
                        {trigger.name}
                    </Chip>
                ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button onClick={handleSave}>Save Changes</Button>
            </div>
        </Modal>
    );
};

interface CheckinAddModalProps {
    isOpen: boolean;
    onClose: () => void;
    triggers: Trigger[];
    onSave: (log: TriggerLog) => void;
    triggerLogs: TriggerLog[];
}

const CheckinAddModal = ({ isOpen, onClose, triggers, onSave, triggerLogs }: CheckinAddModalProps) => {
    const [date, setDate] = React.useState('');
    const [values, setValues] = React.useState<{ [key: string]: boolean }>({});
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

    const handleDateChange = (newDate: string) => {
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

    const handleToggle = (triggerId: string) => {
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

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Add Daily Check-in">
            <div className="space-y-4">
                <div>
                    <Label htmlFor="checkin-date">Date</Label>
                    <Input
                        type="date"
                        id="checkin-date"
                        value={date}
                        onChange={e => handleDateChange(e.target.value)}
                        max={new Date().toISOString().split('T')[0]} // Can't log for future
                    />
                    {warning && <p className="text-xs text-dark-warning mt-1">{warning}</p>}
                </div>
                <div>
                    <Label>Triggers</Label>
                    <div className="flex flex-wrap gap-2">
                        {triggers.map(trigger => (
                            <Chip key={trigger.id} selected={!!values[trigger.id]} onClick={() => handleToggle(trigger.id)}>
                                {trigger.name}
                            </Chip>
                        ))}
                    </div>
                </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button onClick={handleSave}>Save Check-in</Button>
            </div>
        </Modal>
    );
};

const AttackLog = ({ attacks, updateAttack, deleteAttack, symptoms, setSymptoms }: Pick<LogAndSettingsProps, 'attacks' | 'updateAttack' | 'deleteAttack' | 'symptoms' | 'setSymptoms'>) => {
    const [editingAttack, setEditingAttack] = React.useState<MigraineAttack | null>(null);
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


    return (
        <Card title="Migraine Attack History">
            <div className="space-y-4">
                {paginatedAttacks.length > 0 ? paginatedAttacks.map(attack => (
                    <div key={attack.id} className="p-4 bg-dark-bg rounded-lg">
                        <div className="flex justify-between items-start gap-4">
                            <div className='flex-grow'>
                                <p className="font-semibold text-dark-text-primary">{safeFormatDateTime(attack.startTime)}</p>
                                <p className="text-sm text-dark-text-secondary">Severity: {attack.severity}/10</p>
                                {attack.symptoms.length > 0 && (
                                    <div className="mt-2">
                                        <p className="text-xs font-medium text-dark-text-secondary mb-1">Symptoms:</p>
                                        <div className="flex flex-wrap gap-1">
                                            {attack.symptoms.map(symptom => (
                                                <Chip key={symptom} className="text-xs px-2 py-0.5 cursor-default">{symptom}</Chip>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {attack.notes && <p className="text-xs text-dark-text-secondary mt-2 italic">Notes: "{attack.notes}"</p>}
                            </div>
                            <div className="flex space-x-2 flex-shrink-0">
                                <Button variant="secondary" onClick={() => setEditingAttack(attack)}>Edit</Button>
                                <Button variant="danger" onClick={() => window.confirm('Are you sure?') && deleteAttack(attack.id)}><TrashIcon/></Button>
                            </div>
                        </div>
                    </div>
                )) : (
                    <p className="text-dark-text-secondary text-center py-4">No attacks logged yet.</p>
                )}
            </div>

            {totalPages > 1 && (
                <div className="mt-6 flex justify-between items-center text-sm">
                    <Button variant="secondary" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
                        Previous
                    </Button>
                    <span className="text-dark-text-secondary">
                        Page {currentPage} of {totalPages}
                    </span>
                    <Button variant="secondary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
                        Next
                    </Button>
                </div>
            )}
             {editingAttack && (
                <AttackLogModal 
                    isOpen={!!editingAttack} 
                    onClose={() => setEditingAttack(null)} 
                    onSave={(updated) => {
                        updateAttack(updated);
                        setEditingAttack(null);
                    }}
                    attack={editingAttack}
                    symptoms={symptoms}
                    setSymptoms={setSymptoms}
                />
             )}
        </Card>
    );
};

const MedicationManager = ({ medications, setMedications, medicationIntakes, updateMedicationIntake, deleteMedicationIntake }: Pick<LogAndSettingsProps, 'medications' | 'setMedications' | 'medicationIntakes' | 'updateMedicationIntake' | 'deleteMedicationIntake'>) => {
    const [isMedModalOpen, setIsMedModalOpen] = React.useState(false);
    const [editingMed, setEditingMed] = React.useState<Medication | null>(null);
    const [isEditIntakeModalOpen, setIsEditIntakeModalOpen] = React.useState(false);
    const [editingIntake, setEditingIntake] = React.useState<MedicationIntake | null>(null);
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

    const MED_TYPE_DISPLAY: Record<string, string> = {
        [MedicationType.Abortive]: 'Abortive',
        [MedicationType.Preventive]: 'Preventive',
        [MedicationType.CGRPInhibitor]: 'CGRP Inhibitor'
    };

    const handleSaveMedication = (med: Medication) => {
        if (med.id) { // Editing
            setMedications(prev => prev.map(m => m.id === med.id ? med : m));
        } else { // Adding
            setMedications(prev => [...prev, { ...med, id: `med-${Date.now()}` }]);
        }
        setIsMedModalOpen(false);
        setEditingMed(null);
    }
    
    const handleDeleteMedication = (medId: string) => {
        if (window.confirm("Are you sure you want to delete this medication? This cannot be undone.")) {
            setMedications(prev => prev.filter(m => m.id !== medId));
        }
    }

    const openIntakeEditor = (intake: MedicationIntake) => {
        setEditingIntake(intake);
        setIsEditIntakeModalOpen(true);
    };

    const closeIntakeEditor = () => {
        setEditingIntake(null);
        setIsEditIntakeModalOpen(false);
    };

    const handleSaveIntake = (updatedIntake: MedicationIntake) => {
        updateMedicationIntake(updatedIntake);
        closeIntakeEditor();
    };

    const handleDeleteIntake = (intakeId: string) => {
        if (window.confirm("Are you sure you want to delete this intake log? This action cannot be undone.")) {
            deleteMedicationIntake(intakeId);
        }
    };
    
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card title="Manage Medications">
                <ul className="space-y-2 mb-4">
                {medications.map(med => (
                    <li key={med.id} className="flex justify-between items-center p-3 bg-dark-bg rounded">
                        <div>
                            <span className="font-semibold">{med.name}</span>
                            <span className="text-xs text-dark-text-secondary ml-2">({MED_TYPE_DISPLAY[med.type] || med.type})</span>
                            {med.type === MedicationType.Preventive && med.reminderEnabled && med.reminderTimes && (
                                <div className="flex items-center text-xs text-dark-accent mt-1">
                                    <BellIcon /> <span className="ml-1">Reminders at {med.reminderTimes.join(', ')}</span>
                                </div>
                            )}
                        </div>
                        <div className='flex gap-2'>
                           <Button variant="secondary" onClick={() => { setEditingMed(med); setIsMedModalOpen(true); }}>Edit</Button>
                           <Button variant="danger" onClick={() => handleDeleteMedication(med.id)}><TrashIcon/></Button>
                        </div>
                    </li>
                ))}
                </ul>
                <Button onClick={() => { setEditingMed(null); setIsMedModalOpen(true); }}><PlusIcon/> Add Medication</Button>
            </Card>
            <Card title="Recent Medication Intakes">
                 <div className="space-y-3">
                    {paginatedIntakes.length > 0 ? paginatedIntakes.map(intake => {
                        const med = medications.find(m => m.id === intake.medicationId);
                        return (
                            <div key={intake.id} className="text-sm p-2 bg-dark-bg rounded">
                                <div className="flex justify-between items-center gap-2">
                                    <div className="flex-grow">
                                        <p className="font-semibold">{med?.name || 'Unknown'} - {intake.dose}</p>
                                        <p className="text-dark-text-secondary">{safeFormatDateTime(intake.timestamp)}</p>
                                    </div>
                                    <div className="flex gap-2 flex-shrink-0">
                                        <Button variant="secondary" onClick={() => openIntakeEditor(intake)}>Edit</Button>
                                        <Button variant="danger" onClick={() => handleDeleteIntake(intake.id)}><TrashIcon/></Button>
                                    </div>
                                </div>
                            </div>
                        )
                    }) : (
                        <p className="text-dark-text-secondary text-center py-4">No medication intakes logged.</p>
                    )}
                </div>
                 {totalPages > 1 && (
                    <div className="mt-6 flex justify-between items-center text-sm">
                        <Button variant="secondary" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
                            Previous
                        </Button>
                        <span className="text-dark-text-secondary">
                            Page {currentPage} of {totalPages}
                        </span>
                        <Button variant="secondary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
                            Next
                        </Button>
                    </div>
                )}
            </Card>
             <MedicationModal 
                isOpen={isMedModalOpen}
                onClose={() => { setIsMedModalOpen(false); setEditingMed(null); }}
                onSave={handleSaveMedication}
                medication={editingMed}
            />
            {editingIntake && <MedicationIntakeEditModal 
                isOpen={isEditIntakeModalOpen}
                onClose={closeIntakeEditor}
                onSave={handleSaveIntake}
                intake={editingIntake}
                medications={medications}
            />}
        </div>
    )
}

const TriggerManager = ({ triggers, setTriggers }: Pick<LogAndSettingsProps, 'triggers' | 'setTriggers'>) => {
    const [newTriggerName, setNewTriggerName] = React.useState('');
    
    const handleAddTrigger = () => {
        if (newTriggerName && !triggers.some(t => t.name.toLowerCase() === newTriggerName.toLowerCase())) {
            const newTrigger: Trigger = {
                id: `trigger-${Date.now()}-${newTriggerName.toLowerCase().replace(/\s/g, '-')}`,
                name: newTriggerName,
            };
            setTriggers(prev => [...prev, newTrigger]);
            setNewTriggerName('');
        }
    };
    
    const handleDeleteTrigger = (triggerId: string) => {
        setTriggers(prev => prev.filter(t => t.id !== triggerId));
    };

    return (
        <Card title="Manage Triggers">
            <p className="text-sm text-dark-text-secondary mb-4">Add or remove potential triggers to track in your daily check-in.</p>
            <div className="space-y-2 mb-6">
                {triggers.map(t => (
                    <div key={t.id} className="flex justify-between items-center p-3 bg-dark-bg rounded-md">
                        <span className="font-semibold">{t.name}</span>
                        <Button variant="danger" onClick={() => handleDeleteTrigger(t.id)}><TrashIcon /></Button>
                    </div>
                ))}
            </div>
             <div className="flex items-center gap-2 mt-4">
                <Input 
                    type="text"
                    placeholder="New trigger name..."
                    value={newTriggerName}
                    onChange={(e) => setNewTriggerName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddTrigger()}
                />
                <Button onClick={handleAddTrigger}>Add Trigger</Button>
            </div>
        </Card>
    )
}

const SymptomManager = ({ symptoms, setSymptoms }: Pick<LogAndSettingsProps, 'symptoms' | 'setSymptoms'>) => {
    const [newSymptomName, setNewSymptomName] = React.useState('');
    
    const handleAddSymptom = () => {
        if (newSymptomName && !symptoms.some(s => s.toLowerCase() === newSymptomName.toLowerCase())) {
            setSymptoms(prev => [...prev, newSymptomName]);
            setNewSymptomName('');
        }
    };
    
    const handleDeleteSymptom = (symptomToDelete: string) => {
        setSymptoms(prev => prev.filter(s => s !== symptomToDelete));
    };

    return (
        <Card title="Manage Symptoms">
            <p className="text-sm text-dark-text-secondary mb-4">Add or remove symptoms to select from when logging an attack.</p>
            <div className="space-y-2 mb-6">
                {symptoms.map(symptom => (
                    <div key={symptom} className="flex justify-between items-center p-3 bg-dark-bg rounded-md">
                        <span className="font-semibold">{symptom}</span>
                        <Button variant="danger" onClick={() => handleDeleteSymptom(symptom)}><TrashIcon /></Button>
                    </div>
                ))}
            </div>
             <div className="flex items-center gap-2 mt-4">
                <Input 
                    type="text"
                    placeholder="New symptom name..."
                    value={newSymptomName}
                    onChange={(e) => setNewSymptomName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddSymptom()}
                />
                <Button onClick={handleAddSymptom}>Add Symptom</Button>
            </div>
        </Card>
    )
}

const CheckinManager = ({ triggerLogs, triggers, upsertTriggerLog }: Pick<LogAndSettingsProps, 'triggerLogs' | 'triggers' | 'upsertTriggerLog'>) => {
    const [editingLog, setEditingLog] = React.useState<TriggerLog | null>(null);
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


    return (
        <Card title="Daily Check-in History">
            <div className="space-y-3">
                {paginatedLogs.length > 0 ? paginatedLogs.map(log => {
                    const loggedTriggers = log.values ? triggers.filter(t => log.values[t.id]) : [];
                    return (
                        <div key={log.date} className="p-3 bg-dark-bg rounded-md flex justify-between items-center">
                            <div>
                                <p className="font-semibold">{safeFormatDateTime(log.date, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }, log.date)}</p>
                                <div className="flex flex-wrap gap-1 mt-1">
                                    {loggedTriggers.length > 0
                                        ? loggedTriggers.map(t => (
                                            <Chip key={t.id} selected className="text-xs px-2 py-0.5 cursor-default">{t.name}</Chip>
                                        ))
                                        : <p className="text-xs text-dark-text-secondary">No triggers logged.</p>
                                    }
                                </div>
                            </div>
                            <Button variant="secondary" onClick={() => setEditingLog(log)}>Edit</Button>
                        </div>
                    );
                }) : (
                     <p className="text-dark-text-secondary text-center py-4">No check-ins logged yet.</p>
                )}
            </div>

            {totalPages > 1 && (
                <div className="mt-6 flex justify-between items-center text-sm">
                    <Button variant="secondary" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
                        Previous
                    </Button>
                    <span className="text-dark-text-secondary">
                        Page {currentPage} of {totalPages}
                    </span>
                    <Button variant="secondary" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
                        Next
                    </Button>
                </div>
            )}


            <div className="mt-6">
                <Button onClick={() => setIsAddModalOpen(true)}><PlusIcon /> Add Past Check-in</Button>
            </div>

            {editingLog && (
                <CheckinEditModal 
                    isOpen={!!editingLog}
                    onClose={() => setEditingLog(null)}
                    log={editingLog}
                    triggers={triggers}
                    onSave={(updatedLog) => {
                        upsertTriggerLog(updatedLog);
                        setEditingLog(null);
                    }}
                />
            )}
            {isAddModalOpen && (
                <CheckinAddModal
                    isOpen={isAddModalOpen}
                    onClose={() => setIsAddModalOpen(false)}
                    triggers={triggers}
                    triggerLogs={triggerLogs}
                    onSave={(newLog) => {
                        upsertTriggerLog(newLog);
                        setIsAddModalOpen(false);
                    }}
                />
            )}
        </Card>
    );
};

const DataManager = ({ appData, setAppData }: Pick<LogAndSettingsProps, 'appData' | 'setAppData'>) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);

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

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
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

    return (
        <Card title="Data Management">
            <p className="text-sm text-dark-text-secondary mb-4">All your data is stored locally in your browser. You can export it to a file as a backup or to move to another device.</p>
            <div className="flex gap-4">
                <Button onClick={handleExport}>Export All Data</Button>
                <Button variant="secondary" onClick={handleImportClick}>Import Data</Button>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".json" />
            </div>
            <div className="mt-6 p-3 bg-dark-warning/10 border border-dark-warning/30 rounded-lg">
                <p className="font-semibold text-dark-warning">Warning</p>
                <p className="text-sm text-dark-text-secondary">Importing data will completely replace your existing data. Please make sure you have a backup if needed.</p>
            </div>
        </Card>
    );
};

interface AppSettingsProps {
    checkinReminderEnabled: boolean;
    setCheckinReminderEnabled: React.Dispatch<React.SetStateAction<boolean>>;
    checkinReminderTime: string;
    setCheckinReminderTime: React.Dispatch<React.SetStateAction<string>>;
    ongoingAttackReminderEnabled: boolean;
    setOngoingAttackReminderEnabled: React.Dispatch<React.SetStateAction<boolean>>;
    ongoingAttackReminderFrequency: number;
    setOngoingAttackReminderFrequency: React.Dispatch<React.SetStateAction<number>>;
}

const AppSettings = ({ checkinReminderEnabled, setCheckinReminderEnabled, checkinReminderTime, setCheckinReminderTime, ongoingAttackReminderEnabled, setOngoingAttackReminderEnabled, ongoingAttackReminderFrequency, setOngoingAttackReminderFrequency }: AppSettingsProps) => {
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
            return <p className="text-dark-text-secondary">Notifications are not supported by your browser.</p>
        }
        
        switch (permission) {
            case 'granted':
                return <p className="text-dark-success">Enabled. You will receive medication reminders.</p>;
            case 'denied':
                return <p className="text-dark-danger">Disabled. To receive reminders, please enable notifications for this app in your device's settings.</p>;
            default:
                return <p className="text-dark-text-secondary">Not configured. Click the button to enable reminders.</p>;
        }
    };

    return (
        <Card title="App Settings">
            <div className="space-y-6 divide-y divide-dark-border">
                <div className="pt-6 first:pt-0">
                    <h4 className="font-semibold text-dark-text-primary">Notification Permissions</h4>
                    <p className="text-sm text-dark-text-secondary mb-2">
                        Migraine Tracker can send you notifications for your preventive medication reminders. This requires your permission.
                    </p>
                    <div className="p-4 bg-dark-bg rounded-lg flex items-center justify-between flex-wrap gap-4">
                        <div>
                            <p className="font-medium">Status</p>
                            {renderPermissionStatus()}
                        </div>
                        {isNotificationApiSupported && permission === 'default' && (
                            <Button onClick={requestPermission}>Enable Notifications</Button>
                        )}
                    </div>
                </div>
                <div className="pt-6 first:pt-0">
                    <h4 className="font-semibold text-dark-text-primary">Daily Check-in Reminder</h4>
                    <p className="text-sm text-dark-text-secondary mb-2">
                        Enable a daily notification to remind you to complete your check-in. This requires notification permissions to be granted.
                    </p>
                    <div className="p-4 bg-dark-bg rounded-lg space-y-4">
                        <div className="flex items-center space-x-2">
                            <input
                                type="checkbox"
                                id="checkin-reminder"
                                checked={checkinReminderEnabled}
                                onChange={e => setCheckinReminderEnabled(e.target.checked)}
                                className="h-4 w-4 rounded border-dark-border text-dark-primary focus:ring-dark-primary"
                            />
                            <Label htmlFor="checkin-reminder" className="mb-0">Enable daily check-in reminder</Label>
                        </div>
                        {checkinReminderEnabled && (
                            <div>
                                <Label htmlFor="checkin-time">Reminder Time</Label>
                                <Input
                                    type="time"
                                    id="checkin-time"
                                    value={checkinReminderTime}
                                    onChange={e => setCheckinReminderTime(e.target.value)}
                                    className="max-w-xs"
                                />
                            </div>
                        )}
                    </div>
                </div>
                <div className="pt-6 first:pt-0">
                    <h4 className="font-semibold text-dark-text-primary">Ongoing Attack Reminder</h4>
                    <p className="text-sm text-dark-text-secondary mb-2">
                        Receive periodic notifications while a migraine attack is active to remind you to check in. This requires notification permissions to be granted.
                    </p>
                    <div className="p-4 bg-dark-bg rounded-lg space-y-4">
                        <div className="flex items-center space-x-2">
                            <input
                                type="checkbox"
                                id="ongoing-attack-reminder"
                                checked={ongoingAttackReminderEnabled}
                                onChange={e => setOngoingAttackReminderEnabled(e.target.checked)}
                                className="h-4 w-4 rounded border-dark-border text-dark-primary focus:ring-dark-primary"
                            />
                            <Label htmlFor="ongoing-attack-reminder" className="mb-0">Enable ongoing attack reminders</Label>
                        </div>
                        {ongoingAttackReminderEnabled && (
                            <div>
                                <Label htmlFor="ongoing-attack-frequency">Reminder Frequency (hours)</Label>
                                <Input
                                    type="number"
                                    id="ongoing-attack-frequency"
                                    value={ongoingAttackReminderFrequency}
                                    onChange={e => {
                                        const value = parseInt(e.target.value, 10);
                                        if (value > 0) {
                                            setOngoingAttackReminderFrequency(value);
                                        }
                                    }}
                                    min="1"
                                    className="max-w-xs"
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
};

const LogAndSettings = (props: LogAndSettingsProps) => {
    const [activeTab, setActiveTab] = React.useState<Tab>('attacks');

    return (
        <div className="space-y-6">
             <h2 className="text-3xl font-bold text-dark-text-primary">Log & Settings</h2>
            <div className="border-b border-dark-border">
                <nav className="-mb-px flex space-x-6 flex-wrap">
                    <TabButton active={activeTab === 'attacks'} onClick={() => setActiveTab('attacks')}>Attack Log</TabButton>
                    <TabButton active={activeTab === 'meds'} onClick={() => setActiveTab('meds')}>Medications</TabButton>
                    <TabButton active={activeTab === 'triggers'} onClick={() => setActiveTab('triggers')}>Triggers</TabButton>
                    <TabButton active={activeTab === 'symptoms'} onClick={() => setActiveTab('symptoms')}>Symptoms</TabButton>
                    <TabButton active={activeTab === 'checkins'} onClick={() => setActiveTab('checkins')}>Daily Check-ins</TabButton>
                    <TabButton active={activeTab === 'data'} onClick={() => setActiveTab('data')}>Data Management</TabButton>
                    <TabButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')}>App Settings</TabButton>
                </nav>
            </div>
            <div>
                {activeTab === 'attacks' && <AttackLog {...props} />}
                {activeTab === 'meds' && <MedicationManager {...props} />}
                {activeTab === 'triggers' && <TriggerManager {...props} />}
                {activeTab === 'symptoms' && <SymptomManager {...props} />}
                {activeTab === 'checkins' && <CheckinManager {...props} />}
                {activeTab === 'data' && <DataManager {...props} />}
                {activeTab === 'settings' && <AppSettings 
                    checkinReminderEnabled={props.checkinReminderEnabled}
                    setCheckinReminderEnabled={props.setCheckinReminderEnabled}
                    checkinReminderTime={props.checkinReminderTime}
                    setCheckinReminderTime={props.setCheckinReminderTime}
                    ongoingAttackReminderEnabled={props.ongoingAttackReminderEnabled}
                    setOngoingAttackReminderEnabled={props.setOngoingAttackReminderEnabled}
                    ongoingAttackReminderFrequency={props.ongoingAttackReminderFrequency}
                    setOngoingAttackReminderFrequency={props.setOngoingAttackReminderFrequency}
                />}
            </div>
        </div>
    );
};

export default LogAndSettings;