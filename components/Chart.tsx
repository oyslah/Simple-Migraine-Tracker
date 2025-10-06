import * as React from 'react';
import Chart from 'chart.js/auto';
import type { ChartType, ChartData, ChartOptions } from 'chart.js';

interface ChartComponentProps {
    type: ChartType;
    data: ChartData;
    options: ChartOptions;
}

const ChartComponent: React.FC<ChartComponentProps> = ({ type, data, options }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    let chartInstance: Chart | null = null;
    if (canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        chartInstance = new Chart(context, {
          type,
          data,
          options,
        });
      }
    }

    return () => {
      chartInstance?.destroy();
    };
  }, [type, data, options]);

  return <canvas ref={canvasRef} />;
};

export default ChartComponent;
