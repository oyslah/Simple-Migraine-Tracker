
import * as React from 'react';
import { Card, Button, Modal, Label, Input, Textarea, Select, Chip, TrashIcon } from './ui';
import { MigraineAttack, Trigger, TriggerLog, Medication, MedicationType, MedicationIntake } from '../types';
import AttackLogModal from './AttackLogModal';
import { safeFormatDateTime, safeToDateTimeLocal, toLocalDateString } from '../services/utils';

interface DashboardProps {
    attacks: MigraineAttack[];
    triggers: Trigger[];
    triggerLogs: TriggerLog[];
    addAttack: (attack: MigraineAttack) => void;
    updateAttack: (attack: MigraineAttack) => void;
    deleteAttack: (attackId: string) => void;
    upsertTriggerLog: (log: TriggerLog) => void;
    medications: Medication[];
    addMedicationIntake: (intake: MedicationIntake) => void;
    symptoms: string[];
    setSymptoms: React.Dispatch<React.SetStateAction<string[]>>;
}

interface MedicationLogModalProps {
    isOpen: boolean;
    onClose: () => void;
    medications: Medication[];
    onSave: (intake: MedicationIntake) => void;
}

const MedicationLogModal = ({ isOpen, onClose, medications, onSave }: MedicationLogModalProps) => {
    const loggableMeds = medications.filter(m => m.type === MedicationType.Abortive || m.type === MedicationType.CGRPInhibitor);
    const [medicationId, setMedicationId] = React.useState('');
    const [timestamp, setTimestamp] = React.useState('');
    const [dose, setDose] = React.useState('');

    // Effect to initialize/reset form state when the modal opens.
    React.useEffect(() => {
        if (isOpen) {
            // Set the timestamp to the current time. This happens only when opening.
            setTimestamp(safeToDateTimeLocal(new Date()));
            
            // Set a valid default medication selection, or clear if none exist.
            const firstValidMedId = loggableMeds[0]?.id || '';
            setMedicationId(firstValidMedId);
            
            // The dose will be set by the other effect.
        }
    }, [isOpen]);

    // Effect to update the dose whenever the selected medication changes.
    React.useEffect(() => {
        if (medicationId) {
            const selectedMed = medications.find(m => m.id === medicationId);
            setDose(selectedMed?.dose || '');
        } else {
            setDose('');
        }
    }, [medicationId, medications]);


    const handleSave = () => {
        if (!medicationId) {
            alert("Please select a medication.");
            return;
        }
        if (!timestamp) {
            alert("Please enter a time for the medication intake.");
            return;
        }
        try {
            const intakeDate = new Date(timestamp);
            if (isNaN(intakeDate.getTime())) throw new Error("Invalid timestamp");

            onSave({
                id: `intake-${Date.now()}`,
                medicationId,
                timestamp: intakeDate.toISOString(),
                dose: dose || "N/A"
            });
            onClose();
        } catch (error) {
            console.error("Error logging medication:", error);
            alert("Could not log medication. Please ensure the date and time are valid.");
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Log Medication Use">
            <div className="space-y-4">
                <div>
                    <Label htmlFor="med-select">Medication</Label>
                    <Select id="med-select" value={medicationId} onChange={e => setMedicationId(e.target.value)}>
                        {loggableMeds.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </Select>
                </div>
                <div>
                    <Label htmlFor="med-dose">Dose</Label>
                    <Input id="med-dose" placeholder="e.g., 50mg" value={dose} onChange={e => setDose(e.target.value)} />
                </div>
                <div>
                    <Label htmlFor="med-time">Time Taken</Label>
                    <Input type="datetime-local" id="med-time" value={timestamp} onChange={e => setTimestamp(e.target.value)} />
                </div>
            </div>
            <div className="mt-6 flex justify-end space-x-2">
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button onClick={handleSave}>Log Intake</Button>
            </div>
        </Modal>
    )
};

const WelcomeHeader = ({ attacks }: { attacks: MigraineAttack[] }) => {
    const [message, setMessage] = React.useState<React.ReactNode>(null);

    React.useEffect(() => {
        const updateMessage = () => {
            const now = new Date();
            // State 1: No attacks
            if (attacks.length === 0) {
                setMessage(
                    <>
                        <h2 className="text-2xl font-bold text-dark-text-primary">Welcome</h2>
                        <p className="text-dark-text-secondary">How are you feeling today?</p>
                    </>
                );
                return; // No interval needed
            }

            const latestAttack = attacks[0];

            // State 2: Ongoing attack
            if (latestAttack && !latestAttack.endTime) {
                const startTime = new Date(latestAttack.startTime);
                if (isNaN(startTime.getTime())) {
                    setMessage(<p className="text-dark-text-secondary">Ongoing attack with invalid start time.</p>);
                    return;
                }

                const diffMs = now.getTime() - startTime.getTime();
                const totalMinutes = Math.floor(diffMs / (1000 * 60));
                const totalHours = Math.floor(totalMinutes / 60);
                const totalDays = Math.floor(totalHours / 24);
                
                let durationText;
                if (totalDays > 0) {
                    const remainingHours = totalHours % 24;
                    durationText = `${totalDays} day${totalDays !== 1 ? 's' : ''}`;
                    if (remainingHours > 0) {
                        durationText += ` and ${remainingHours} hour${remainingHours !== 1 ? 's' : ''}`;
                    }
                } else if (totalHours > 0) {
                    durationText = `${totalHours} hour${totalHours !== 1 ? 's' : ''}`;
                } else {
                    durationText = `${totalMinutes} minute${totalMinutes !== 1 ? 's' : ''}`;
                }
                
                setMessage(
                    <h2 className="text-2xl font-bold text-dark-text-primary leading-tight">
                        You've been having a migraine attack for {durationText}.
                    </h2>
                );
                return;
            }
            
            // State 3: Migraine-free
            const lastFinishedAttack = attacks.find(a => a.endTime);
            if (lastFinishedAttack && lastFinishedAttack.endTime) {
                const endTime = new Date(lastFinishedAttack.endTime);
                if (isNaN(endTime.getTime())) {
                     setMessage(<p className="text-dark-text-secondary">Could not calculate migraine-free duration.</p>);
                    return;
                }

                const diffMs = now.getTime() - endTime.getTime();
                const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

                setMessage(
                    <h2 className="text-2xl font-bold text-dark-text-primary leading-tight">
                        You've been migraine free for {diffDays} day{diffDays !== 1 ? 's' : ''} and {diffHours} hour{diffHours !== 1 ? 's' : ''}.
                    </h2>
                );
            } else {
                 // Fallback: This happens if there are attacks, but none have finished.
                 // The 'ongoing attack' logic should catch this, but it's a safe default.
                 setMessage(
                    <>
                        <h2 className="text-2xl font-bold text-dark-text-primary">Welcome Back</h2>
                        <p className="text-dark-text-secondary">How are you feeling today?</p>
                    </>
                );
            }
        };

        updateMessage();
        if (attacks.length > 0) {
            const intervalId = setInterval(updateMessage, 60000); // Update every minute
            return () => clearInterval(intervalId);
        }
    }, [attacks]);

    return (
        // Add a min-height to prevent layout shift while message is calculating
        <div className="min-h-[56px] flex flex-col justify-center flex-grow">
            {message}
        </div>
    );
};


const Dashboard = ({ attacks, triggers, triggerLogs, upsertTriggerLog, addAttack, updateAttack, deleteAttack, medications, addMedicationIntake, symptoms, setSymptoms }: DashboardProps) => {
    const [isAttackModalOpen, setIsAttackModalOpen] = React.useState(false);
    const [isMedLogModalOpen, setIsMedLogModalOpen] = React.useState(false);
    const [editingAttack, setEditingAttack] = React.useState<MigraineAttack | null>(null);

    // Memoize today's date string to keep it stable across re-renders.
    const todayDate = React.useMemo(() => toLocalDateString(new Date()), []);
    
    // Memoize the log for today from props.
    const todayLog = React.useMemo(() => {
        return triggerLogs.find(l => l.date === todayDate)?.values || {};
    }, [triggerLogs, todayDate]);

    // Local state for the user's check-in edits.
    const [dailyCheckinState, setDailyCheckinState] = React.useState<{[key: string]: boolean}>(todayLog);
    
    // Effect to synchronize local state with props, crucial for async data loading.
    React.useEffect(() => {
        setDailyCheckinState(todayLog);
    }, [todayLog]);
    
    const todayFormatted = React.useMemo(() => new Date().toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    }), []);

    const handleCheckinToggle = (triggerId: string) => {
        setDailyCheckinState(prev => ({...prev, [triggerId]: !prev[triggerId]}));
    }

    const handleSaveCheckin = () => {
        const newLog: TriggerLog = {
            date: todayDate,
            values: dailyCheckinState,
        };
        upsertTriggerLog(newLog);
        alert('Daily check-in saved!');
    };

    const handleLogAttackClick = () => {
        // Attacks are sorted by startTime descending, so attacks[0] is the latest.
        const ongoingAttack = attacks[0] && !attacks[0].endTime ? attacks[0] : null;

        if (ongoingAttack) {
            // If there's an ongoing attack, open it for editing.
            setEditingAttack(ongoingAttack);
        } else {
            // Otherwise, open a new attack log.
            setIsAttackModalOpen(true);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
                <Card>
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                        <WelcomeHeader attacks={attacks} />
                        <div className="flex space-x-4 flex-shrink-0">
                             <Button variant="secondary" onClick={() => setIsMedLogModalOpen(true)}>Log Medication</Button>
                            <Button variant="primary" onClick={handleLogAttackClick}>Log Migraine Attack</Button>
                        </div>
                    </div>
                </Card>
                <Card title={`Daily Check-in - ${todayFormatted}`}>
                     <p className="text-sm text-dark-text-secondary mb-4">Tap any potential triggers you experienced today.</p>
                    <div className="flex flex-wrap gap-2">
                       {triggers.map(trigger => (
                           <Chip 
                            key={trigger.id}
                            selected={!!dailyCheckinState[trigger.id]}
                            onClick={() => handleCheckinToggle(trigger.id)}
                           >
                               {trigger.name}
                           </Chip>
                       ))}
                    </div>
                    <div className="mt-6 flex justify-end">
                        <Button onClick={handleSaveCheckin}>Save Check-in</Button>
                    </div>
                </Card>
            </div>
            <div className="lg:col-span-1">
                <Card title="Recent Attacks">
                    {attacks.length > 0 ? (
                        <ul className="space-y-3">
                            {attacks.slice(0, 5).map(attack => (
                                <li key={attack.id} className="p-3 bg-dark-bg rounded-md flex justify-between items-center gap-2">
                                    <div>
                                        <p className="font-semibold">{safeFormatDateTime(attack.startTime)}</p>
                                        <p className="text-sm text-dark-text-secondary">Severity: {attack.severity}/10</p>
                                    </div>
                                    <div className="flex space-x-2 flex-shrink-0">
                                        <Button variant="secondary" className="px-2 py-1 text-sm" onClick={() => setEditingAttack(attack)}>Edit</Button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-dark-text-secondary">No recent attacks logged.</p>
                    )}
                </Card>
            </div>

            <AttackLogModal 
              isOpen={isAttackModalOpen}
              onClose={() => setIsAttackModalOpen(false)}
              onSave={(attack) => {
                const attackDate = toLocalDateString(new Date(attack.startTime));
                const latestTriggerLog = triggerLogs.find(log => log.date === attackDate);
                const attackWithTriggers = {
                    ...attack,
                    triggers: latestTriggerLog?.values || {},
                };
                addAttack(attackWithTriggers);
                setIsAttackModalOpen(false);
              }}
              symptoms={symptoms}
              setSymptoms={setSymptoms}
            />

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
            
            <MedicationLogModal
                isOpen={isMedLogModalOpen}
                onClose={() => setIsMedLogModalOpen(false)}
                medications={medications}
                onSave={addMedicationIntake}
            />
        </div>
    );
};

export default Dashboard;