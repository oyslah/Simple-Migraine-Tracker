


import * as React from 'react';
import { Modal, Label, Input, Textarea, Chip, Button } from './ui';
import { MigraineAttack } from '../types';
import { safeToDateTimeLocal } from '../services/utils';

export interface AttackLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (attack: MigraineAttack) => void;
  attack?: MigraineAttack | null;
  symptoms: string[];
  setSymptoms: React.Dispatch<React.SetStateAction<string[]>>;
}

const AttackLogModal = ({ isOpen, onClose, onSave, attack, symptoms: availableSymptoms, setSymptoms }: AttackLogModalProps) => {
    const [startTime, setStartTime] = React.useState('');
    const [endTime, setEndTime] = React.useState('');
    const [severity, setSeverity] = React.useState(5);
    const [symptoms, setLocalSymptoms] = React.useState<string[]>([]);
    const [notes, setNotes] = React.useState('');
    const [customSymptom, setCustomSymptom] = React.useState('');
    const [error, setError] = React.useState<string | null>(null);

    React.useEffect(() => {
        if (isOpen) {
            // Safely set initial form state to prevent crashes and handle timezones correctly.
            // For new attacks, default to now (local time). For existing, safely parse the date string.
            setStartTime(safeToDateTimeLocal(attack?.startTime || new Date()));
            setEndTime(safeToDateTimeLocal(attack?.endTime));
            setSeverity(attack?.severity ?? 5);
            setLocalSymptoms(attack?.symptoms ?? []);
            setNotes(attack?.notes ?? '');
            setCustomSymptom('');
            setError(null); // Clear any previous errors when the modal opens
        }
    }, [isOpen, attack]);

    const handleSymptomToggle = (symptom: string) => {
        setLocalSymptoms(prev => prev.includes(symptom) ? prev.filter(s => s !== symptom) : [...prev, symptom]);
    };

    const handleAddCustomSymptom = () => {
        if (customSymptom && !symptoms.includes(customSymptom)) {
            setLocalSymptoms(prev => [...prev, customSymptom]);
        }
        setCustomSymptom('');
    }

    const handleSave = () => {
        setError(null); // Reset error state on each save attempt

        if (!startTime) {
            setError("Please provide a start time for the attack.");
            return;
        }

        try {
            const startDate = new Date(startTime);
            if (isNaN(startDate.getTime())) {
                setError("The start time is not a valid date.");
                return;
            }

            let endDate: Date | undefined;
            if (endTime) {
                endDate = new Date(endTime);
                if (isNaN(endDate.getTime())) {
                    setError("The end time is not a valid date.");
                    return;
                }
            }
            
            if (endDate && startDate > endDate) {
                setError("The end time cannot be before the start time.");
                return;
            }
            
            const newAttack: MigraineAttack = {
                id: attack?.id || `attack-${Date.now()}`,
                startTime: startDate.toISOString(),
                endTime: endDate ? endDate.toISOString() : undefined,
                severity,
                symptoms,
                notes,
                triggers: attack?.triggers || {},
            };
            
            // Add any newly created custom symptoms to the master list
            const newCustomSymptoms = symptoms.filter(s => !availableSymptoms.includes(s));
            if (newCustomSymptoms.length > 0) {
                setSymptoms(prev => [...new Set([...prev, ...newCustomSymptoms])]);
            }

            onSave(newAttack);

        } catch (error) {
            console.error("Error saving attack:", error);
            setError("An unexpected error occurred. Please check the console.");
        }
    };

    const allSymptoms = React.useMemo(() => {
        return [...new Set([...availableSymptoms, ...symptoms])];
    }, [availableSymptoms, symptoms]);
    
    const modalId = React.useMemo(() => (attack?.id || 'new'), [attack]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={attack ? 'Edit Migraine Attack' : 'Log Migraine Attack'}>
            <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <Label htmlFor={`startTime-${modalId}`}>Start Time</Label>
                        <Input type="datetime-local" id={`startTime-${modalId}`} value={startTime} onChange={e => setStartTime(e.target.value)} />
                    </div>
                    <div>
                        <Label htmlFor={`endTime-${modalId}`}>End Time (optional)</Label>
                        <Input type="datetime-local" id={`endTime-${modalId}`} value={endTime} onChange={e => setEndTime(e.target.value)} />
                    </div>
                </div>
                <div>
                    <Label htmlFor={`severity-${modalId}`}>Severity: {severity}/10</Label>
                    <input type="range" id={`severity-${modalId}`} min="0" max="10" value={severity} onChange={e => setSeverity(parseInt(e.target.value, 10))} className="w-full h-2 bg-dark-border rounded-lg appearance-none cursor-pointer" />
                </div>
                <div>
                    <Label>Symptoms</Label>
                    <div className="flex flex-wrap gap-2">
                        {allSymptoms.map(symptom => (
                            <Chip key={symptom} selected={symptoms.includes(symptom)} onClick={() => handleSymptomToggle(symptom)}>{symptom}</Chip>
                        ))}
                    </div>
                    <div className="flex items-center mt-3 gap-2">
                        <Input 
                            type="text" 
                            placeholder="Add other symptom..." 
                            value={customSymptom}
                            onChange={e => setCustomSymptom(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleAddCustomSymptom()}
                        />
                        <Button variant="secondary" onClick={handleAddCustomSymptom}>Add</Button>
                    </div>
                </div>
                <div>
                    <Label htmlFor={`notes-${modalId}`}>Notes</Label>
                    <Textarea id={`notes-${modalId}`} value={notes} onChange={e => setNotes(e.target.value)} rows={3}/>
                </div>
            </div>
            
            {error && (
                <div className="mt-4 p-3 bg-dark-danger/10 border border-dark-danger/50 text-dark-danger text-sm rounded-md" role="alert">
                    {error}
                </div>
            )}

            <div className="mt-6 flex justify-end">
                <Button onClick={handleSave}>Save Attack</Button>
            </div>
        </Modal>
    );
};

export default AttackLogModal;