import React from 'react';
import { Bike, Car, Truck, Bus, CarFront, Package } from 'lucide-react';

interface VehicleIconProps {
  icon: string;
  className?: string;
}

export const VehicleIcon: React.FC<VehicleIconProps> = ({ icon, className = 'w-6 h-6' }) => {
  switch (icon.toLowerCase()) {
    case 'bike':
      return <Bike className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'auto':
      return <CarFront className={className} />;
    case 'van':
      return <Car className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'bus':
      return <Bus className={className} />;
    default:
      return <Package className={className} />;
  }
};
