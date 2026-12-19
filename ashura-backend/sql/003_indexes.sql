-- فهارس للاستعلامات الأكثر استخدامًا. نفّذ كل سطر لوحده.
-- إذا طلع "Duplicate key name" يعني الفهرس موجود أصلاً (مثلاً أنشأه الـ FOREIGN KEY)، تجاهله.
-- قبل/بعد: EXPLAIN SELECT ... وتأكد إن عمود key مو NULL
CREATE INDEX idx_usage_sub_date     ON usage_records (subscription_id, usage_date);
CREATE INDEX idx_bills_sub_issue    ON bills (subscription_id, issue_date);
CREATE INDEX idx_subs_customer      ON subscriptions (customer_id);
CREATE INDEX idx_payments_bill      ON payments (bill_id);
CREATE INDEX idx_tickets_customer   ON support_tickets (customer_id, created_at);
CREATE INDEX idx_complaints_customer ON complaints (customer_id, created_at);
CREATE INDEX idx_interactions_cust  ON agent_interactions (customer_id, interaction_id);
CREATE INDEX idx_outages_status     ON network_outages (status);
