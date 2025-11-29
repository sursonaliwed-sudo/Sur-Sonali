import React, { useEffect, useRef } from 'react';

interface VisualizerProps {
  analyser: AnalyserNode | null;
  isConnected: boolean;
}

const Visualizer: React.FC<VisualizerProps> = ({ analyser, isConnected }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Reset canvas if disconnected
    if (!isConnected || !analyser) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // Draw a subtle resting line
      ctx.beginPath();
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      return;
    }

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const width = canvas.width;
      const height = canvas.height;
      const barWidth = (width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      // Draw mirrored visualization for a cleaner look
      const centerX = width / 2;
      
      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 2; // Scale down
        
        // Use Sur Sonali Wedding colors (Gold/Rose)
        // Gradient or simple fill
        const gradient = ctx.createLinearGradient(0, height/2 - barHeight, 0, height/2 + barHeight);
        gradient.addColorStop(0, '#D4AF37'); // Gold
        gradient.addColorStop(1, '#F4C2C2'); // Rose

        ctx.fillStyle = gradient;

        // Draw top half
        ctx.fillRect(centerX + x, height / 2 - barHeight / 2, barWidth, barHeight);
        ctx.fillRect(centerX - x, height / 2 - barHeight / 2, barWidth, barHeight);

        x += barWidth + 1;
        
        // Optimize loop: we don't need all bins if canvas is small
        if (x > centerX) break;
      }
    };

    draw();

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, isConnected]);

  return (
    <canvas 
      ref={canvasRef} 
      width={600} 
      height={150} 
      className="w-full h-32 rounded-lg"
    />
  );
};

export default Visualizer;