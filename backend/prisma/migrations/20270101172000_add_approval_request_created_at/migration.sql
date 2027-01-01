-- Add created_at column to approval_requests so GET /approvals and /approvals/:id return createdAt
ALTER TABLE "approval_requests"
ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill existing records from earliest related activity log or reviewed_at (when available)
UPDATE "approval_requests" a
SET "created_at" = sub."earliest_at"
FROM (
  SELECT
    ar."approval_id",
    LEAST(
      COALESCE(MIN(l."created_at"), ar."reviewed_at"),
      COALESCE(ar."reviewed_at", MIN(l."created_at"))
    ) AS "earliest_at"
  FROM "approval_requests" ar
  LEFT JOIN "activity_logs" l
    ON l."entity_type" = 'APPROVAL_REQUEST'
   AND l."entity_id" = ar."approval_id"
  GROUP BY ar."approval_id", ar."reviewed_at"
) sub
WHERE a."approval_id" = sub."approval_id"
  AND sub."earliest_at" IS NOT NULL;
