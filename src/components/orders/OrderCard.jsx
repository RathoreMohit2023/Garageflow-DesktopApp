import { Calendar, Car, Fuel, Gauge, Phone, User } from 'lucide-react';
import { formatDate, money } from '../../data/orders';

export default function OrderCard({ order, onClick }) {
  const { jobCardNo, customer = {}, vehicle = {} } = order;
  return (
    <button type="button" className="gf-order-card" onClick={onClick}>
      <div className="gf-order-top">
        <span className="gf-jobno">{jobCardNo}</span>
        <span className="gf-date">
          <Calendar size={12} style={{ verticalAlign: -1, marginRight: 4 }} />
          {formatDate(order.date)}
        </span>
      </div>
      <div className="gf-order-line">
        <User size={15} /> <b>{customer.name}</b>
      </div>
      <div className="gf-order-line">
        <Phone size={15} /> {customer.mobile}
      </div>
      <div className="gf-order-line">
        <Car size={15} /> {vehicle.vehicleNo} — {vehicle.manufacturer} {vehicle.model}
      </div>
      <div className="gf-order-line gf-muted">
        <Fuel size={15} /> {vehicle.fuelType} <Gauge size={15} /> {vehicle.kmReading} • Created by{' '}
        {order.createdBy || 'Unknown'}
      </div>
      <div className="gf-divider" />
      <div className="gf-order-foot">
        <span>Total</span>
        <b>{money(order.total)}</b>
      </div>
    </button>
  );
}
