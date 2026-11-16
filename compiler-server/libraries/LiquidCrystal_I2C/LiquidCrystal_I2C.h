/* Circuit Lab's own LiquidCrystal_I2C (MIT license).
   Same commands as the common LiquidCrystal_I2C library, for a 16x2 or 20x4 HD44780 display
   on a PCF8574 I2C backpack (P0=RS, P1=RW, P2=EN, P3=backlight, P4..P7=D4..D7). Written from the
   HD44780 and PCF8574 datasheets. */
#ifndef CL_LIQUIDCRYSTAL_I2C_H
#define CL_LIQUIDCRYSTAL_I2C_H
#include <Arduino.h>
#include <Print.h>

class LiquidCrystal_I2C : public Print {
public:
  LiquidCrystal_I2C(uint8_t addr, uint8_t cols, uint8_t rows);
  void init();
  void begin(uint8_t cols = 0, uint8_t rows = 0, uint8_t charsize = 0);
  void clear();
  void home();
  void setCursor(uint8_t col, uint8_t row);
  void display();   void noDisplay();
  void cursor();    void noCursor();
  void blink();     void noBlink();
  void backlight(); void noBacklight();
  void setBacklight(uint8_t on);
  void scrollDisplayLeft(); void scrollDisplayRight();
  void leftToRight(); void rightToLeft();
  void autoscroll();  void noAutoscroll();
  void createChar(uint8_t slot, uint8_t map[]);
  void createChar(uint8_t slot, const char *map);
  void command(uint8_t v);
  virtual size_t write(uint8_t v);
  using Print::write;
  /* older names some sketches use */
  void cursor_on() { cursor(); }   void cursor_off() { noCursor(); }
  void blink_on() { blink(); }     void blink_off() { noBlink(); }
  void printstr(const char *s) { print(s); }
private:
  void send(uint8_t v, uint8_t mode);
  void nibble(uint8_t v);
  void out(uint8_t v);
  uint8_t _addr, _cols, _rows, _bl, _ctrl, _mode;
};
#endif
