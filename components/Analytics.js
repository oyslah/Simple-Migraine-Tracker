import * as React from 'react';
import { MedicationType } from '../types.js';
import { Card, Chip } from './ui.js';
import { toLocalDateString } from '../services/utils.js';
import ChartComponent from './Chart.js';

const commonChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: 'top',
            labels: {
                color: '#f5e6d3',
            },
        },
        tooltip: {
            backgroundColor: 'rgba(93, 64, 55, 0.9)',
            titleColor: '#f5e6d3',
            bodyColor: '#f5e6d3',
            borderColor: '#795548',
            borderWidth: 1,
        },
    },
    scales: {
        x: {
            ticks: {
                color: '#d7ccc8',
                maxRotation: 0,
                autoSkip: true,
            },
            grid: {
                color: 'rgba(245, 230, 211, 0.1)',
            },
             border: {
                color: 'rgba(245, 230, 211, 0.2)',
            },
        },
        y: {
            ticks: {
                color: '#d7ccc8',
            },
            grid: {
                color: 'rgba(245, 230, 211, 0.1)',
            },
             border: {
                color: 'rgba(245, 230, 211, 0.2)',
            },
        },
    },
};

/**
 * Generates an array of month strings (e.g., '2023-01') between two dates.
 */
const getMonthRange = (startDate, endDate) => {
    const startYear = startDate.getFullYear();
    const startMonth = startDate.getMonth();
    const endYear = endDate.getFullYear();
    const endMonth = endDate.getMonth();
    
    const months = [];
    for (let year = startYear; year <= endYear; year++) {
        const monthStart = (year === startYear) ? startMonth : 0;
        const monthEnd = (year === endYear) ? endMonth : 11;
        
        for (let month = monthStart; month <= monthEnd; month++) {
            months.push(`${year}-${String(month + 1).padStart(2, '0')}`);
        }
    }
    return months;
};

const Analytics = ({ attacks, medicationIntakes, medications, triggers, triggerLogs, mohRules }) => {
    const [timeRange, setTimeRange] = React.useState('12m');

    const filteredAttacks = React.useMemo(() => {
        if (timeRange === 'all') {
            return attacks;
        }
        const months = timeRange === '12m' ? 12 : 24;
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - months);
        cutoffDate.setDate(1); // Start from the beginning of the month
        cutoffDate.setHours(0, 0, 0, 0);

        return attacks.filter(attack => new Date(attack.startTime) >= cutoffDate);
    }, [attacks, timeRange]);
    
    const filteredTriggerLogs = React.useMemo(() => {
        if (timeRange === 'all') {
            return triggerLogs;
        }
        const months = timeRange === '12m' ? 12 : 24;
        const cutoffDate = new Date();
        cutoffDate.setMonth(cutoffDate.getMonth() - months);
        cutoffDate.setDate(1); // Start from the beginning of the month
        cutoffDate.setHours(0, 0, 0, 0);

        return triggerLogs.filter(log => {
            try {
                // log.date is 'YYYY-MM-DD'. Creating date from parts ensures it's interpreted in local timezone.
                const [year, month, day] = log.date.split('-').map(Number);
                const logDate = new Date(year, month - 1, day);
                return logDate >= cutoffDate;
            } catch {
                return false;
            }
        });
    }, [triggerLogs, timeRange]);

    // Memoized calculation for Migraine Days Per Month
    const migraineDaysData = React.useMemo(() => {
        try {
            if (!filteredAttacks || filteredAttacks.length === 0) return null;

            const validDates = filteredAttacks
              .flatMap(a => [a.startTime, a.endTime])
              .filter((d) => !!d)
              .map(d => new Date(d))
              .filter(d => !isNaN(d.getTime()));

            if (validDates.length === 0) return null;
            
            validDates.sort((a, b) => a.getTime() - b.getTime());
            const firstDate = validDates[0];
            const lastDate = validDates[validDates.length - 1];

            const impactedDays = new Set();
            filteredAttacks.forEach(attack => {
                const startDate = new Date(attack.startTime);
                if (isNaN(startDate.getTime())) return;
                
                const endDate = attack.endTime ? new Date(attack.endTime) : startDate;
                if (isNaN(endDate.getTime()) || endDate < startDate) return;

                let currentDate = new Date(startDate);
                currentDate.setHours(0, 0, 0, 0);

                const finalDate = new Date(endDate);
                finalDate.setHours(0, 0, 0, 0);

                while (currentDate <= finalDate) {
                    impactedDays.add(toLocalDateString(currentDate));
                    currentDate.setDate(currentDate.getDate() + 1);
                }
            });

            const dataByMonth = {};
            impactedDays.forEach(dayString => {
                const monthKey = dayString.substring(0, 7); // 'YYYY-MM'
                dataByMonth[monthKey] = (dataByMonth[monthKey] || 0) + 1;
            });
            
            const fullMonthRange = getMonthRange(firstDate, lastDate);

            const labels = fullMonthRange.map(month => {
                const [year, monthNum] = month.split('-');
                return new Date(parseInt(year), parseInt(monthNum) - 1, 1).toLocaleString('default', { month: 'short', year: '2-digit' });
            });
            const data = fullMonthRange.map(month => dataByMonth[month] || 0);

            return {
                labels,
                datasets: [{
                    label: 'Days with Migraine',
                    data: data,
                    backgroundColor: 'rgba(129, 199, 132, 0.6)',
                    borderColor: 'rgba(129, 199, 132, 1)',
                    borderWidth: 1,
                }],
            };
        } catch (error) {
            console.error("Error calculating migraine days data:", error);
            return null;
        }
    }, [filteredAttacks]);
    
    const migraineDaysOptions = {
        ...commonChartOptions,
        scales: {
            ...commonChartOptions.scales,
            y: {
                ...commonChartOptions.scales?.y,
                type: 'linear',
                title: { display: true, text: 'Number of Days', color: '#d7ccc8' },
                beginAtZero: true,
                ticks: {
                    ...commonChartOptions.scales?.y?.ticks,
                    stepSize: 1,
                }
            },
        },
        plugins: {
            ...commonChartOptions.plugins,
            legend: {
                display: false,
            }
        }
    };
    
    // Memoized calculation for Attack Frequency and Severity
    const attackFrequencyData = React.useMemo(() => {
        try {
            const validAttacks = filteredAttacks.filter(attack => {
                const date = new Date(attack.startTime);
                return !isNaN(date.getTime());
            });

            if (validAttacks.length === 0) return null;
            
            validAttacks.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
            const firstDate = new Date(validAttacks[0].startTime);
            const lastDate = new Date(validAttacks[validAttacks.length - 1].startTime);

            const dataByMonth = {};
            validAttacks.forEach(attack => {
                const date = new Date(attack.startTime);
                const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                if (!dataByMonth[dateKey]) {
                    dataByMonth[dateKey] = { count: 0, severitySum: 0 };
                }
                dataByMonth[dateKey].count++;
                dataByMonth[dateKey].severitySum += attack.severity;
            });

            if (Object.keys(dataByMonth).length === 0) return null;

            const fullMonthRange = getMonthRange(firstDate, lastDate);

            const labels = fullMonthRange.map(month => {
                const [year, monthNum] = month.split('-');
                return new Date(parseInt(year), parseInt(monthNum) - 1, 15).toLocaleString('default', { month: 'short', year: '2-digit' });
            });
            
            const counts = fullMonthRange.map(month => dataByMonth[month]?.count || 0);
            const avgSeverities = fullMonthRange.map(month => {
                const monthData = dataByMonth[month];
                // For months with no attacks, the average severity should be 0 to reflect no activity.
                return (monthData && monthData.count > 0) ? (monthData.severitySum / monthData.count) : 0;
            });
            
            // Only show trend line if there are at least two distinct months with data
            if (Object.keys(dataByMonth).length < 2) return null;

            return {
                labels,
                datasets: [
                    {
                        label: 'Number of Attacks',
                        data: counts,
                        borderColor: '#a1662f',
                        backgroundColor: 'rgba(161, 102, 47, 0.5)',
                        yAxisID: 'y',
                        tension: 0.1
                    },
                    {
                        label: 'Average Severity',
                        data: avgSeverities,
                        borderColor: '#ffb74d',
                        backgroundColor: 'rgba(255, 183, 77, 0.5)',
                        yAxisID: 'y1',
                        tension: 0.1,
                        spanGaps: false,
                    }
                ],
            };
        } catch (error) {
            console.error("Error calculating attack frequency data:", error);
            return null; // Return null on error to prevent crash
        }
    }, [filteredAttacks]);

    const attackFrequencyOptions = {
        ...commonChartOptions,
        scales: {
            x: commonChartOptions.scales?.x,
            y: {
                ...commonChartOptions.scales?.y,
                type: 'linear',
                display: true,
                position: 'left',
                title: { display: true, text: 'Number of Attacks', color: '#d7ccc8'},
                beginAtZero: true,
            },
            y1: {
                ...commonChartOptions.scales?.y,
                type: 'linear',
                display: true,
                position: 'right',
                min: 0,
                max: 10,
                title: { display: true, text: 'Avg Severity (0-10)', color: '#d7ccc8'},
                grid: { drawOnChartArea: false },
            },
        }
    };
    
    // Memoized calculation for Trigger Correlation
    const triggerCorrelationData = React.useMemo(() => {
        try {
            if (filteredAttacks.length === 0 || !triggers.length || filteredTriggerLogs.length === 0) return null;

            const migraineStartDays = new Set(
                filteredAttacks.map(attack => toLocalDateString(attack.startTime)).filter(Boolean)
            );
            if (migraineStartDays.size === 0) return null;

            const triggerStats = {};
            triggers.forEach(t => {
                triggerStats[t.id] = {
                    name: t.name,
                    triggerDaysCount: 0,
                    migraineDaysWithTriggerCount: 0,
                };
            });

            filteredTriggerLogs.forEach(log => {
                const logDate = log.date;
                if (!log.values || !logDate) return;

                Object.keys(log.values).forEach(triggerId => {
                    if (log.values[triggerId] && triggerStats[triggerId]) {
                        triggerStats[triggerId].triggerDaysCount++;

                        const [year, month, day] = logDate.split('-').map(num => parseInt(num, 10));
                        const logDateObj = new Date(year, month - 1, day);
                        
                        const nextDayObj = new Date(logDateObj);
                        nextDayObj.setDate(nextDayObj.getDate() + 1);
                        const nextDayString = toLocalDateString(nextDayObj);

                        if (migraineStartDays.has(logDate) || migraineStartDays.has(nextDayString)) {
                            triggerStats[triggerId].migraineDaysWithTriggerCount++;
                        }
                    }
                });
            });

            const correlationAnalysis = Object.values(triggerStats)
                .map(stats => {
                    if (stats.triggerDaysCount === 0) return null;
                    return {
                        name: stats.name,
                        percentage: (stats.migraineDaysWithTriggerCount / stats.triggerDaysCount) * 100,
                        triggerDaysCount: stats.triggerDaysCount,
                        migraineDaysWithTriggerCount: stats.migraineDaysWithTriggerCount,
                    };
                })
                .filter(item => item && item.triggerDaysCount > 0)
                .sort((a, b) => b.percentage - a.percentage);

            if (correlationAnalysis.length === 0) return null;

            const labels = correlationAnalysis.map(item => item.name);
            const data = correlationAnalysis.map(item => item.percentage);
            const meta = correlationAnalysis.map(item => ({
                migraineDays: item.migraineDaysWithTriggerCount,
                totalDays: item.triggerDaysCount
            }));

            return {
                labels,
                datasets: [{
                    label: 'Migraine Chance on Trigger Day (%)',
                    data: data,
                    backgroundColor: 'rgba(245, 124, 0, 0.6)',
                    borderColor: 'rgba(245, 124, 0, 1)',
                    borderWidth: 1,
                    meta: meta,
                }],
            };
        } catch (error) {
            console.error("Error calculating trigger correlation data:", error);
            return null;
        }
    }, [filteredAttacks, triggers, filteredTriggerLogs]);

    const triggerCorrelationOptions = {
        ...commonChartOptions,
        indexAxis: 'y',
        plugins: {
            ...commonChartOptions.plugins,
            title: { display: false },
            legend: { display: false },
            tooltip: { 
                ...commonChartOptions.plugins?.tooltip,
                callbacks: {
                    label: function(context) {
                        const percentage = context.raw;
                        const metaData = (context.dataset).meta?.[context.dataIndex];
                        if (metaData) {
                            const { migraineDays, totalDays } = metaData;
                            return `On the ${totalDays} days this was logged, a migraine followed on ${migraineDays} of them (${percentage.toFixed(1)}%).`;
                        }
                        return `Migraine occurred on ${percentage.toFixed(1)}% of days with this trigger.`;
                    }
                }
            }
        },
        scales: {
            x: {
                ...commonChartOptions.scales?.x,
                type: 'linear',
                title: { display: true, text: 'Migraine Probability on Trigger Days (%)', color: '#d7ccc8'},
                ticks: {
                    ...commonChartOptions.scales?.x?.ticks,
                    callback: (value) => value + "%"
                },
                max: 100,
            },
            y: commonChartOptions.scales?.y
        }
    };
    
    // Memoized calculation for Symptom Frequency
    const symptomFrequencyData = React.useMemo(() => {
        try {
            if (!attacks || attacks.length === 0) return null;

            // Sort attacks to get the most recent ones first, handling potential invalid dates.
            const sortedAttacks = [...attacks].sort((a, b) => {
                const timeA = new Date(a.startTime);
                const timeB = new Date(b.startTime);
                
                const isValidA = !isNaN(timeA.getTime());
                const isValidB = !isNaN(timeB.getTime());

                if (isValidA && !isValidB) return -1;
                if (!isValidA && isValidB) return 1;
                if (!isValidA && !isValidB) return 0;

                return timeB.getTime() - timeA.getTime();
            });

            // Use the last 50 attacks to keep the data relevant.
            const recentAttacks = sortedAttacks.slice(0, 50);

            const symptomCounts = {};
            recentAttacks.forEach(attack => {
                attack.symptoms.forEach(symptom => {
                    symptomCounts[symptom] = (symptomCounts[symptom] || 0) + 1;
                });
            });

            if (Object.keys(symptomCounts).length === 0) return null;

            const sortedSymptoms = Object.entries(symptomCounts)
                .sort(([, a], [, b]) => b - a);

            const labels = sortedSymptoms.map(([symptom]) => symptom);
            const data = sortedSymptoms.map(([, count]) => count);

            return {
                labels,
                datasets: [{
                    label: 'Symptom Occurrences',
                    data,
                    backgroundColor: 'rgba(229, 115, 115, 0.6)',
                    borderColor: 'rgba(229, 115, 115, 1)',
                    borderWidth: 1,
                }],
            };
        } catch (error) {
            console.error("Error calculating symptom frequency data:", error);
            return null;
        }
    }, [attacks]);

    const symptomFrequencyOptions = {
        ...commonChartOptions,
        indexAxis: 'y',
        plugins: {
            ...commonChartOptions.plugins,
            title: { display: false },
            legend: { display: false }
        },
        scales: {
            x: {
                ...commonChartOptions.scales?.x,
                type: 'linear',
                title: { display: true, text: 'Number of Occurrences', color: '#d7ccc8'},
                beginAtZero: true,
                ticks: {
                    ...commonChartOptions.scales?.x?.ticks,
                    stepSize: 1,
                }
            },
            y: {
                ...commonChartOptions.scales?.y,
                ticks: {
                     ...commonChartOptions.scales?.y?.ticks,
                    autoSkip: false
                }
            }
        }
    };

    // Memoized calculation for MOH Risk
    const mohData = React.useMemo(() => {
        try {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const intakesInLast30Days = medicationIntakes.filter(intake => {
                try {
                    return new Date(intake.timestamp) >= thirtyDaysAgo;
                } catch { return false; }
            });

            const getPercentage = (days, threshold) => {
                if (threshold > 0) {
                    return Math.min((days / threshold) * 100, 100);
                }
                // If threshold is 0, any usage is considered overuse.
                return days > 0 ? 100 : 0;
            };

            // Create a map for quick lookup of medication types
            const medTypeMap = new Map(medications.map(med => [med.id, med.type]));
    
            // Filter for abortive intakes in the last 30 days
            const abortiveIntakesInLast30Days = intakesInLast30Days.filter(intake => 
                medTypeMap.get(intake.medicationId) === MedicationType.Abortive
            );
    
            // 1. Calculate the 'Any Combination' rule
            const uniqueAbortiveMedsTaken = new Set(
                abortiveIntakesInLast30Days.map(intake => intake.medicationId)
            );
    
            let anyComboDays = 0;
            // The "combination" rule only applies if more than one distinct abortive med was used.
            if (uniqueAbortiveMedsTaken.size > 1) {
                anyComboDays = new Set(
                    abortiveIntakesInLast30Days.map(i => toLocalDateString(i.timestamp))
                ).size;
            }

            const anyComboData = {
                name: 'Any Combination of Meds',
                days: anyComboDays,
                threshold: 9,
                percentage: getPercentage(anyComboDays, 9),
            };

            // 2. Calculate rules for each specific category
            const categoryData = mohRules.map(rule => {
                const relevantMedIds = new Set(
                    medications
                        .filter(med => 
                            med.type === MedicationType.Abortive && 
                            med.mohCategories?.includes(rule.medicationType)
                        )
                        .map(med => med.id)
                );

                const daysWithIntake = new Set(
                    intakesInLast30Days
                        .filter(intake => relevantMedIds.has(intake.medicationId))
                        .map(i => toLocalDateString(i.timestamp))
                ).size;
                
                return {
                    name: rule.medicationType,
                    days: daysWithIntake,
                    threshold: rule.threshold,
                    percentage: getPercentage(daysWithIntake, rule.threshold)
                };
            });

            return [anyComboData, ...categoryData];
        } catch (error) {
            console.error("Error calculating MOH data:", error);
            return []; // Return empty array on error
        }
    }, [medicationIntakes, medications, mohRules]);
    
    const timeRangeOptions = [
        { id: '12m', label: 'Last 12 Months' },
        { id: '24m', label: 'Last 24 Months' },
        { id: 'all', label: 'All Time' },
    ];

    return (
        React.createElement('div', { className: "space-y-6" },
            React.createElement('h2', { className: "text-3xl font-bold text-dark-text-primary" }, "Analytics"),
            
            React.createElement('div', { className: "grid grid-cols-1 xl:grid-cols-2 gap-6" },
                React.createElement(Card, { className: "xl:col-span-2" },
                    React.createElement('div', { className: "flex flex-col sm:flex-row justify-between sm:items-center gap-4" },
                        React.createElement('div', { className: 'flex-grow' },
                            React.createElement('h3', { className: "text-xl font-bold text-dark-text-primary" }, "Trends Over Time"),
                             React.createElement('p', { className: "text-sm text-dark-text-secondary" },
                                "View historical data for migraine days and attack frequency."
                            )
                        ),
                        React.createElement('div', { className: "flex items-center gap-2 flex-shrink-0 bg-dark-bg p-1 rounded-full" },
                            timeRangeOptions.map(option => (
                                React.createElement(Chip, 
                                    {
                                        key: option.id,
                                        selected: timeRange === option.id,
                                        onClick: () => setTimeRange(option.id)
                                    },
                                    option.label
                                )
                            ))
                        )
                    )
                ),
                React.createElement(Card, { title: "Migraine Days Per Month" },
                    React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4 -mt-2" },
                        "Total number of calendar days impacted by a migraine attack each month."
                    ),
                   React.createElement('div', { className: "h-96" },
                        migraineDaysData ? (
                            React.createElement(ChartComponent, { type: "bar", data: migraineDaysData, options: migraineDaysOptions })
                        ) : (
                            React.createElement('div', { className: "flex items-center justify-center h-full" },
                               React.createElement('p', { className: "text-dark-text-secondary text-center" }, "Log your migraine attacks to see this chart.")
                            )
                        )
                   )
                ),
                React.createElement(Card, { title: "Attack Frequency & Severity" },
                   React.createElement('div', { className: "h-96" },
                        attackFrequencyData ? (
                            React.createElement(ChartComponent, { type: "line", data: attackFrequencyData, options: attackFrequencyOptions })
                        ) : (
                            React.createElement('div', { className: "flex items-center justify-center h-full" },
                               React.createElement('p', { className: "text-dark-text-secondary text-center" }, "Not enough data to display a trend. Please log attacks in at least two different months.")
                            )
                        )
                   )
                ),
                React.createElement(Card, { title: "Trigger Impact Analysis" },
                    React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4 -mt-2" },
                        "This chart shows the percentage of days a migraine occurred when a trigger was logged on that day or the day before. This helps identify triggers with a higher probability of being followed by an attack."
                    ),
                    React.createElement('div', { className: "h-96" },
                       triggerCorrelationData && triggerCorrelationData.labels.length > 0 ? (
                            React.createElement(ChartComponent, { type: "bar", data: triggerCorrelationData, options: triggerCorrelationOptions })
                       ) : (
                           React.createElement('div', { className: "flex items-center justify-center h-full" },
                             React.createElement('p', { className: "text-dark-text-secondary text-center" }, "Not enough data to perform analysis. Log your daily triggers and migraine attacks to see this chart.")
                           )
                       )
                    )
                ),
                React.createElement(Card, { title: "Symptom Frequency" },
                    React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4 -mt-2" },
                        "Common symptoms reported during your last 50 migraine attacks to highlight current patterns."
                    ),
                    React.createElement('div', { className: "h-96" },
                       symptomFrequencyData ? (
                            React.createElement(ChartComponent, { type: "bar", data: symptomFrequencyData, options: symptomFrequencyOptions })
                       ) : (
                           React.createElement('div', { className: "flex items-center justify-center h-full" },
                             React.createElement('p', { className: "text-dark-text-secondary text-center" }, "Log attacks with symptoms to see this chart.")
                           )
                       )
                    )
                ),
                 React.createElement(Card, { title: "Medication Overuse Risk (Last 30 Days)", className: "xl:col-span-2" },
                    React.createElement('p', { className: "text-sm text-dark-text-secondary mb-4" },
                        "This tracks the number of days you've used certain types of acute medication. Frequent use can be a risk factor for Medication Overuse Headache (MOH).",
                        React.createElement('br'),
                        React.createElement('em', { className: "text-xs" }, "This is for informational purposes only and is not medical advice.")
                    ),
                    React.createElement('div', { className: "space-y-4" },
                        mohData.length > 0 ? mohData.map(data => (
                            React.createElement('div', { key: data.name },
                                React.createElement('div', { className: "flex justify-between items-center mb-1 text-sm" },
                                    React.createElement('span', { className: "font-semibold" }, data.name),
                                    React.createElement('span', { className: "text-dark-text-secondary" }, `${data.days} / ${data.threshold} days`)
                                ),
                                React.createElement('div', { className: "w-full bg-dark-bg rounded-full h-2.5" },
                                    React.createElement('div', 
                                        {
                                            className: `h-2.5 rounded-full transition-all duration-500 ${data.percentage >= 80 ? 'bg-dark-danger' : data.percentage >= 50 ? 'bg-dark-warning' : 'bg-dark-primary'}`, 
                                            style: { width: `${data.percentage}%`}
                                        }
                                    )
                                )
                            )
                        )) : (
                             React.createElement('div', { className: "flex items-center justify-center h-full pt-8" },
                                React.createElement('p', { className: "text-dark-text-secondary text-center text-sm" }, "No medication overuse rules are configured or no relevant medications have been taken in the last 30 days.")
                           )
                        )
                    )
                )
            )
        )
    );
};

export default Analytics;