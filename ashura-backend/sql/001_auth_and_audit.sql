-- جداول جديدة فقط. ما يغير الجداول الموجودة غير إضافة فهرس فريد للإيميل
CREATE TABLE IF NOT EXISTS customer_credentials (
  customer_id   INT NOT NULL PRIMARY KEY,
  password_hash VARCHAR(100) NOT NULL,
  created_at    TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_credentials_customer FOREIGN KEY (customer_id) REFERENCES customers (customer_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- سجل بكل أداة نفذها الـ agent (قراءة وتعديل)
CREATE TABLE IF NOT EXISTS agent_audit_log (
  id          BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  tool        VARCHAR(60) NOT NULL,
  arguments   JSON NULL,
  result      JSON NULL,
  created_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_customer (customer_id),
  CONSTRAINT fk_audit_customer FOREIGN KEY (customer_id) REFERENCES customers (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- الدخول بالإيميل يتطلب إنه ما يتكرر
ALTER TABLE customers ADD UNIQUE KEY uq_customers_email (email);
