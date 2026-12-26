package com.peecko.one.utils;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;

public abstract class PeriodUtils {

    private static final DateTimeFormatter OUTPUT_FORMATTER = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public static Integer getPeriod(YearMonth yearMonth) {
        return Integer.parseInt(yearMonth.toString().replace("-", ""));
    }

    /** Whether the period is a year of four digits followed by a month from 01 to 12. */
    public static boolean isValid(Integer period) {
        return period != null && period >= 100001 && period <= 999912 && period % 100 >= 1 && period % 100 <= 12;
    }

    public static YearMonth parse(Integer period) {
        return parse(String.valueOf(period));
    }

    public static YearMonth parse(String period) {
        String value = period.replace("-", "");
        int year = Integer.parseInt(value.substring(0, 4));
        int month = Integer.parseInt(value.substring(4));
        return YearMonth.of(year, month);
    }

    public static LocalDate parsePeriodDay(Integer period, String dd) {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyyMMdd");
        return LocalDate.parse(period + dd, formatter);
    }

    public static String getFirstDateAsString(final YearMonth yearMonth) {
        final LocalDate firstDate = yearMonth.atDay(1);
        return firstDate.format(OUTPUT_FORMATTER);
    }

    public static String getLastDateAsString(final YearMonth yearMonth) {
        final LocalDate lastDate = yearMonth.atEndOfMonth();
        return lastDate.format(OUTPUT_FORMATTER);
    }
}
