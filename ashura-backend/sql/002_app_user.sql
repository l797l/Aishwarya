-- مستخدم للتطبيق بأقل صلاحيات (بدل root). بدّل كلمة المرور قبل التشغيل
CREATE USER IF NOT EXISTS 'ashura_app'@'localhost' IDENTIFIED BY 'CHANGE_ME';
GRANT SELECT ON ashura_telecom_db.* TO 'ashura_app'@'localhost';
GRANT INSERT, UPDATE ON ashura_telecom_db.customers TO 'ashura_app'@'localhost';
GRANT INSERT, UPDATE ON ashura_telecom_db.customer_credentials TO 'ashura_app'@'localhost';
GRANT INSERT ON ashura_telecom_db.support_tickets TO 'ashura_app'@'localhost';
GRANT INSERT ON ashura_telecom_db.complaints TO 'ashura_app'@'localhost';
GRANT INSERT ON ashura_telecom_db.payments TO 'ashura_app'@'localhost';
GRANT INSERT ON ashura_telecom_db.agent_interactions TO 'ashura_app'@'localhost';
GRANT INSERT ON ashura_telecom_db.agent_audit_log TO 'ashura_app'@'localhost';
GRANT INSERT, UPDATE ON ashura_telecom_db.bills TO 'ashura_app'@'localhost';
GRANT INSERT, UPDATE ON ashura_telecom_db.subscriptions TO 'ashura_app'@'localhost';
FLUSH PRIVILEGES;
