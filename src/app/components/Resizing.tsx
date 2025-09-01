import { useState } from 'react';

interface UseResizerProps {
  initialWidth?: number;
  minWidth?: number;
  maxWidth?: number;
}

interface UseResizerReturn {
  leftPanelWidth: number;
  setLeftPanelWidth: (width: number) => void;
  handleMouseDown: (e: React.MouseEvent) => void;
}

export const useResizer = ({
  initialWidth = 25,
  minWidth = 20,
  maxWidth = 30
}: UseResizerProps = {}): UseResizerReturn => {
  const [leftPanelWidth, setLeftPanelWidth] = useState(initialWidth);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    
    const startX = e.clientX;
    const container = (e.target as HTMLElement).closest('.panel-container');
    if (!container) return;
    
    const containerRect = container.getBoundingClientRect();
    const startWidth = leftPanelWidth;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const containerWidth = containerRect.width;
      const deltaPercent = (deltaX / containerWidth) * 100;
      const newWidth = startWidth + deltaPercent;
      
      // Constrain between min and max width
      const constrainedWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
      setLeftPanelWidth(constrainedWidth);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  return {
    leftPanelWidth,
    setLeftPanelWidth,
    handleMouseDown
  };
};
