import Badge from '../ui/Badge';

const MAP = {
  openOrders: ['teal', 'Open'],
  WIP: ['amber', 'WIP'],
  pending: ['slate', 'Pending'],
  Pending: ['slate', 'Pending'],
  paymentDue: ['red', 'Payment Due'],
  PaymentDue: ['red', 'Payment Due'],
  completeOrders: ['green', 'Complete'],
  CompleteOrders: ['green', 'Complete'],
  cancelled: ['red', 'Cancelled'],
};

export default function StatusBadge({ status }) {
  const [tone, label] = MAP[status || 'openOrders'] || ['slate', status];
  return <Badge tone={tone}>{label}</Badge>;
}
