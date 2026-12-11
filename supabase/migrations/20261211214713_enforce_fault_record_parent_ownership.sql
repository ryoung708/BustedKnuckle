-- Preserve all existing fault records and their owning cases.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.diagnostic_fault_records f JOIN public.diagnostic_cases c ON c.id=f.case_id WHERE f.owner_id IS DISTINCT FROM c.owner_id) THEN
   RAISE EXCEPTION 'Review existing fault ownership mismatches before applying policy';
 END IF;
END $$;
ALTER POLICY "Owners can read their diagnostic fault records" ON public.diagnostic_fault_records
 TO authenticated
 USING (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.diagnostic_cases c WHERE c.id = diagnostic_fault_records.case_id AND c.owner_id = (SELECT auth.uid())));
ALTER POLICY "Owners can update their diagnostic fault records" ON public.diagnostic_fault_records
 TO authenticated
 USING (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.diagnostic_cases c WHERE c.id = diagnostic_fault_records.case_id AND c.owner_id = (SELECT auth.uid())))
 WITH CHECK (owner_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.diagnostic_cases c WHERE c.id = diagnostic_fault_records.case_id AND c.owner_id = (SELECT auth.uid())));
