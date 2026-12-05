import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Car,
  ChevronDown,
  ChevronRight,
  Factory,
  Fuel,
  Gauge,
  Hash,
  Home,
  Mail,
  Palette,
  Phone,
  User,
} from 'lucide-react';
import PageHead from '../../components/ui/PageHead';
import Field from '../../components/ui/Field';
import ListPickerModal from '../../components/ui/ListPickerModal';
import AppStorage from '../../firebase/AppStorage';
import { useCustomAlert } from '../../context/AlertContext';
import { REPAIR_ORDERS_KEY, parseJson } from '../../data/orders';

const FUEL_TYPES = ['Petrol', 'Diesel', 'Electric', 'Petrol+CNG'];

const emptyVehicle = {
  vehicleNo: '',
  model: '',
  manufacturer: '',
  year: '',
  color: '',
  fuelType: '',
  chassisNo: '',
  kmReading: '',
};
const emptyCustomer = { name: '', mobile: '+91 ', email: '', address: '' };

const todayInput = () => new Date().toISOString().slice(0, 10);
const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validateMobile = (v) => v.replace('+91 ', '').replace(/\D/g, '').length === 10;
const kmDigits = (v = '') => String(v).replace(/\D/g, '');

export default function CreateRepairOrder() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showWarning, showSuccess } = useCustomAlert();
  const prefill = location.state?.prefillData;

  const [jobDate, setJobDate] = useState(todayInput());
  const [vehicle, setVehicle] = useState(emptyVehicle);
  const [customer, setCustomer] = useState(emptyCustomer);
  const [models, setModels] = useState([]);
  const [makers, setMakers] = useState([]);
  const [previous, setPrevious] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [makerPickerOpen, setMakerPickerOpen] = useState(false);

  useEffect(() => {
    (async () => {
      setModels(parseJson(await AppStorage.getItem('vehicleModels'), []) || []);
      setMakers(parseJson(await AppStorage.getItem('manufacturers'), []) || []);
      const orders = parseJson(await AppStorage.getItem(REPAIR_ORDERS_KEY), []);
      setPrevious(Array.isArray(orders) ? orders : []);
    })();
  }, []);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.customerDetails) setCustomer({ ...emptyCustomer, ...prefill.customerDetails });
    if (prefill.vehicleDetails) setVehicle({ ...emptyVehicle, ...prefill.vehicleDetails });
    showSuccess(
      'Customer Found',
      'Previous customer and vehicle details have been loaded. Please update KM reading and proceed.'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const setV = (key) => (e) => setVehicle((v) => ({ ...v, [key]: e.target.value }));
  const setC = (key) => (e) => setCustomer((c) => ({ ...c, [key]: e.target.value }));

  const searchSuggestions = (text) => {
    const q = text.trim().toLowerCase();
    if (q.length < 3) return setSuggestions([]);
    const seen = new Set();
    const found = previous.filter((o) => {
      const hit =
        o?.vehicle?.vehicleNo?.toLowerCase().includes(q) || (o?.customer?.mobile || '').includes(text.trim());
      const key = `${o?.vehicle?.vehicleNo}|${o?.customer?.mobile}`;
      if (!hit || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    setSuggestions(found.slice(0, 6));
  };

  const pickSuggestion = (order) => {
    setVehicle({ ...emptyVehicle, ...order.vehicle, kmReading: '' });
    setCustomer({ ...emptyCustomer, ...order.customer });
    setSuggestions([]);
    showSuccess(
      'Details Loaded',
      'Previous customer and vehicle details have been filled. Please update KM reading.'
    );
  };

  const onMobile = (e) => {
    let text = e.target.value;
    if (!text.startsWith('+91 ')) text = '+91 ';
    const digits = text.replace('+91 ', '').replace(/\D/g, '').slice(0, 10);
    setCustomer((c) => ({ ...c, mobile: `+91 ${digits}` }));
    searchSuggestions(digits);
  };

  const year = useMemo(() => new Date().getFullYear(), []);

  const next = async () => {
    const { vehicleNo, model, manufacturer, fuelType, kmReading } = vehicle;
    const { name, mobile, email, address } = customer;
    const warn = (t, m) => showWarning(t, m);

    // Required: vehicle no, model, manufacturer, year, fuel type, KM, customer name, contact
    if (!vehicleNo.trim()) return warn('Missing Vehicle Number', 'Please enter the vehicle number.');
    if (vehicleNo.trim().length < 6)
      return warn('Invalid Vehicle Number', 'Vehicle number must be at least 6 characters long.');
    if (!model.trim()) return warn('Missing Vehicle Model', 'Please enter or select the vehicle model.');
    if (!manufacturer.trim())
      return warn('Missing Manufacturer', 'Please enter or select the vehicle manufacturer.');
    if (!String(vehicle.year).trim()) return warn('Missing Year', 'Please enter the manufacturing year.');
    const y = parseInt(vehicle.year, 10);
    if (!(y >= 1900 && y <= year + 1))
      return warn('Invalid Year', 'Please enter a valid manufacturing year.');
    if (!fuelType.trim()) return warn('Missing Fuel Type', 'Please select the fuel type.');
    if (!kmDigits(kmReading)) return warn('Missing KM Reading', 'Please enter the current KM reading.');

    if (!name.trim()) return warn('Missing Customer Name', 'Please enter the customer name.');
    if (name.trim().length < 2)
      return warn('Invalid Name', 'Customer name must be at least 2 characters long.');
    if (!mobile.replace('+91 ', '').replace(/\D/g, ''))
      return warn('Missing Mobile Number', 'Please enter the customer contact number.');
    if (!validateMobile(mobile))
      return warn('Invalid Mobile Number', 'Mobile number must be exactly 10 digits (excluding +91).');

    // Optional, but validate format if the user filled them
    if (email.trim() && !validateEmail(email))
      return warn('Invalid Email', 'Please enter a valid email address (e.g., example@email.com).');
    if (address.trim() && address.trim().length < 5)
      return warn('Invalid Address', 'Please enter a complete address (minimum 5 characters).');

    navigate('/orders/job-card', {
      state: {
        jobDate: new Date(jobDate).toISOString(),
        vehicleDetails: {
          ...vehicle,
          vehicleNo: vehicleNo.trim().toUpperCase(),
          kmReading: `${kmDigits(kmReading)} KM`,
        },
        customerDetails: { ...customer, name: name.trim().toUpperCase() },
      },
    });
  };

  return (
    <>
      <PageHead
        back
        title="Create Repair Order"
        subtitle="Enter vehicle and customer details, then continue to the job card."
        actions={
          <button className="gf-btn gf-btn-primary" onClick={next}>
            Next <ChevronRight size={16} />
          </button>
        }
      />

      <div className="gf-card" style={{ marginBottom: 18, maxWidth: 360 }}>
        <Field
          label="Job Card Date"
          icon={Calendar}
          type="date"
          min={todayInput()}
          value={jobDate}
          onChange={(e) => {
            const next = e.target.value;
            // Block past dates (calendar UI + typed/pasted values)
            if (next && next < todayInput()) {
              showWarning('Invalid Date', 'Please select today or a future date.');
              setJobDate(todayInput());
              return;
            }
            setJobDate(next || todayInput());
          }}
        />
      </div>

      {suggestions.length ? (
        <div className="gf-card" style={{ marginBottom: 18 }}>
          <div className="gf-card-title">Previous customers</div>
          {suggestions.map((o) => (
            <button key={o.id} className="gf-list-item" onClick={() => pickSuggestion(o)}>
              <span>
                <b>{o.vehicle?.vehicleNo}</b> — {o.customer?.name}
                <span className="gf-muted"> • {o.customer?.mobile}</span>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      ) : null}

      <div className="gf-grid gf-grid-2" style={{ alignItems: 'start' }}>
        <div className="gf-card">
          <div className="gf-card-title">Vehicle Details</div>
          <div className="gf-grid gf-grid-2">
            <Field
              className="gf-span-2"
              label="Vehicle No. *"
              icon={Car}
              placeholder="e.g. MH12AB1234"
              value={vehicle.vehicleNo}
              onChange={(e) => {
                setVehicle((v) => ({ ...v, vehicleNo: e.target.value.toUpperCase() }));
                searchSuggestions(e.target.value);
              }}
            />
            <label className="gf-field">
              <span className="gf-label">Model *</span>
              <button
                type="button"
                className="gf-input-wrap gf-picker-wrap"
                onClick={() => setModelPickerOpen(true)}
              >
                <Hash size={18} />
                <span className="gf-picker-trigger">
                  {vehicle.model ? (
                    <span>{vehicle.model}</span>
                  ) : (
                    <span className="placeholder">Select model</span>
                  )}
                  <ChevronDown size={16} className="chev" />
                </span>
              </button>
            </label>
            <label className="gf-field">
              <span className="gf-label">Manufacturer *</span>
              <button
                type="button"
                className="gf-input-wrap gf-picker-wrap"
                onClick={() => setMakerPickerOpen(true)}
              >
                <Factory size={18} />
                <span className="gf-picker-trigger">
                  {vehicle.manufacturer ? (
                    <span>{vehicle.manufacturer}</span>
                  ) : (
                    <span className="placeholder">Select manufacturer</span>
                  )}
                  <ChevronDown size={16} className="chev" />
                </span>
              </button>
            </label>
            <Field
              label="Year *"
              icon={Calendar}
              inputMode="numeric"
              maxLength={4}
              placeholder="YYYY"
              value={vehicle.year}
              onChange={(e) => setVehicle((v) => ({ ...v, year: e.target.value.replace(/\D/g, '') }))}
            />
            <Field label="Color" icon={Palette} value={vehicle.color} onChange={setV('color')} />
            <Field as="select" label="Fuel Type *" icon={Fuel} value={vehicle.fuelType} onChange={setV('fuelType')}>
              <option value="">Select Fuel Type</option>
              {FUEL_TYPES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Field>
            <Field
              label="KM Reading *"
              icon={Gauge}
              inputMode="numeric"
              placeholder="e.g. 45000"
              value={kmDigits(vehicle.kmReading)}
              onChange={(e) => setVehicle((v) => ({ ...v, kmReading: e.target.value.replace(/\D/g, '') }))}
              help="Saved as “… KM”"
            />
            <Field
              className="gf-span-2"
              label="Chassis No."
              icon={Hash}
              value={vehicle.chassisNo}
              onChange={setV('chassisNo')}
            />
          </div>
        </div>

        <div className="gf-card">
          <div className="gf-card-title">Customer Details</div>
          <div className="gf-stack">
            <Field
              label="Customer Name *"
              icon={User}
              value={customer.name}
              onChange={(e) => setCustomer((c) => ({ ...c, name: e.target.value.toUpperCase() }))}
            />
            <Field
              label="Contact No. *"
              icon={Phone}
              maxLength={14}
              value={customer.mobile}
              onChange={onMobile}
            />
            <Field
              label="Email Address"
              icon={Mail}
              type="email"
              placeholder="name@example.com"
              value={customer.email}
              onChange={(e) => setCustomer((c) => ({ ...c, email: e.target.value.toLowerCase().trim() }))}
            />
            <Field
              as="textarea"
              label="Address"
              icon={Home}
              value={customer.address}
              onChange={setC('address')}
            />
          </div>
        </div>
      </div>

      <ListPickerModal
        open={modelPickerOpen}
        onClose={() => setModelPickerOpen(false)}
        title="Vehicle Models"
        items={models}
        value={vehicle.model}
        addLabel="Add more model"
        addPlaceholder="Enter model name"
        emptyText="No models yet. Add one below."
        onConfirm={(model) => setVehicle((v) => ({ ...v, model }))}
        onAddItem={async (name) => {
          const updated = [...models, name];
          await AppStorage.setItem('vehicleModels', JSON.stringify(updated));
          setModels(updated);
        }}
      />

      <ListPickerModal
        open={makerPickerOpen}
        onClose={() => setMakerPickerOpen(false)}
        title="Manufacturers"
        items={makers}
        value={vehicle.manufacturer}
        addLabel="Add more manufacturer"
        addPlaceholder="Enter manufacturer name"
        emptyText="No manufacturers yet. Add one below."
        onConfirm={(manufacturer) => setVehicle((v) => ({ ...v, manufacturer }))}
        onAddItem={async (name) => {
          const updated = [...makers, name];
          await AppStorage.setItem('manufacturers', JSON.stringify(updated));
          setMakers(updated);
        }}
      />
    </>
  );
}
