CREATE SCHEMA lab_guard;
CREATE TABLE lab_guard.instance (purpose text PRIMARY KEY);
INSERT INTO lab_guard.instance VALUES ('sql-query-optimization-lab-v1');
CREATE DATABASE optimization_lab_test TEMPLATE optimization_lab;
