import { useEffect, useState } from 'react';
import { Check, Plus, Save } from 'lucide-react';
import Modal from './Modal';
import Field from './Field';
import { useCustomAlert } from '../../context/AlertContext';

/**
 * Select-from-list modal with optional "Add more" (same pattern as mobile model picker).
 * Shows ~5 rows; the rest scrolls. OK applies the checked item.
 */
export default function ListPickerModal({
  open,
  onClose,
  title = 'Select',
  items = [],
  value = '',
  onConfirm,
  onAddItem,
  addLabel = 'Add more',
  addPlaceholder = 'Enter name',
  emptyText = 'No items yet. Add one below.',
}) {
  const { showWarning, showSuccess } = useCustomAlert();
  const [selected, setSelected] = useState(value || '');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelected(value || '');
    setAdding(false);
    setNewName('');
  }, [open, value]);

  const confirm = () => {
    if (!selected) {
      showWarning('Select an item', 'Please select one item from the list, then press OK.');
      return;
    }
    onConfirm?.(selected);
    onClose?.();
  };

  const saveNew = async () => {
    const name = newName.trim();
    if (!name) {
      showWarning('Missing Name', 'Please enter a name before saving.');
      return;
    }
    if (items.some((i) => i.toLowerCase() === name.toLowerCase())) {
      showWarning('Already Exists', 'This item is already in the list.');
      setSelected(items.find((i) => i.toLowerCase() === name.toLowerCase()) || name);
      setAdding(false);
      setNewName('');
      return;
    }
    setSaving(true);
    try {
      await onAddItem?.(name);
      setSelected(name);
      setAdding(false);
      setNewName('');
      showSuccess('Saved', `"${name}" was added to the list.`);
    } catch (err) {
      console.error(err);
      showWarning('Save Failed', err?.message || 'Unable to save right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Select one item, then press OK. You can also add a new entry."
      footer={
        <>
          <button type="button" className="gf-btn gf-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="gf-btn gf-btn-primary" onClick={confirm} disabled={!selected}>
            OK
          </button>
        </>
      }
    >
      <div className="gf-picker-list" role="listbox" aria-label={title}>
        {items.length === 0 ? (
          <p className="gf-muted" style={{ padding: '18px 8px', textAlign: 'center' }}>
            {emptyText}
          </p>
        ) : (
          items.map((item) => {
            const active = selected === item;
            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={active}
                className={`gf-picker-item ${active ? 'active' : ''}`}
                onClick={() => setSelected(item)}
              >
                <span>{item}</span>
                {active ? <Check size={18} /> : null}
              </button>
            );
          })
        )}
      </div>

      {adding ? (
        <div className="gf-picker-add">
          <Field
            label="New name"
            placeholder={addPlaceholder}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                saveNew();
              }
            }}
            autoFocus
          />
          <div className="gf-row" style={{ gap: 8, marginTop: 8 }}>
            <button type="button" className="gf-btn gf-btn-ghost gf-btn-sm" onClick={() => { setAdding(false); setNewName(''); }}>
              Cancel
            </button>
            <button type="button" className="gf-btn gf-btn-teal gf-btn-sm" onClick={saveNew} disabled={saving}>
              <Save size={14} /> {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="gf-btn gf-btn-ghost gf-btn-block" style={{ marginTop: 12 }} onClick={() => setAdding(true)}>
          <Plus size={16} /> {addLabel}
        </button>
      )}
    </Modal>
  );
}
