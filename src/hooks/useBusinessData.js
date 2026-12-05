import { useEffect, useMemo, useState } from 'react';
import useKvJson from './useKvJson';
import { loadAdvancePaymentsMap } from '../utils/businessReports';

/** Live repair orders + vendor bills + advance payments for Accounts / Reports. */
export default function useBusinessData() {
  const repair = useKvJson('repairOrders', []);
  const vendor = useKvJson('vendorPartOrders', []);
  const [advancesMap, setAdvancesMap] = useState({});
  const [advLoading, setAdvLoading] = useState(true);

  const repairOrders = useMemo(
    () => (Array.isArray(repair.value) ? repair.value : []),
    [repair.value]
  );
  const vendorPartOrders = useMemo(
    () => (Array.isArray(vendor.value) ? vendor.value : []),
    [vendor.value]
  );

  useEffect(() => {
    if (repair.loading) return undefined;
    let cancelled = false;
    setAdvLoading(true);
    loadAdvancePaymentsMap(repairOrders)
      .then((map) => !cancelled && setAdvancesMap(map))
      .catch(() => !cancelled && setAdvancesMap({}))
      .finally(() => !cancelled && setAdvLoading(false));
    return () => {
      cancelled = true;
    };
  }, [repairOrders, repair.loading]);

  return {
    repairOrders,
    vendorPartOrders,
    advancesMap,
    loading: repair.loading || vendor.loading || advLoading,
  };
}
