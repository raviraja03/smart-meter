ALTER TABLE smftrs.failure_cases
    DROP CONSTRAINT IF EXISTS chk_failure_status;

ALTER TABLE smftrs.failure_cases
    ADD CONSTRAINT chk_failure_status
    CHECK (
        current_status = ANY (
            ARRAY[
                'Open',
                'Under Investigation',
                'Assigned',
                'Resolved',
                'Closed',
                'Rejected',
                'Returned to Field',
                'Assigned to R&D',
                'Returned to QA'
            ]::character varying[]
        )
    );
