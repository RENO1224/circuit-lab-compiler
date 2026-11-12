/* Circuit Lab's own LiquidCrystal_I2C (MIT license). See LiquidCrystal_I2C.h. */
#include "LiquidCrystal_I2C.h"
#include <Wire.h>

#define RS 0x01
#define EN 0x04
#define BL 0x08

LiquidCrystal_I2C::LiquidCrystal_I2C(uint8_t addr, uint8_t cols, uint8_t rows)
  : _addr(addr), _cols(cols), _rows(rows), _bl(BL), _ctrl(0x04), _mode(0x02) {}

void LiquidCrystal_I2C::out(uint8_t v) {
  Wire.beginTransmission(_addr);
  Wire.write(v | _bl);
  Wire.endTransmission();
}
void LiquidCrystal_I2C::nibble(uint8_t v) {
  out(v);
  out(v | EN); delayMicroseconds(1);
  out(v & ~EN); delayMicroseconds(50);
}
void LiquidCrystal_I2C::send(uint8_t v, uint8_t mode) {
  nibble((v & 0xF0) | mode);
  nibble(((v << 4) & 0xF0) | mode);
}
void LiquidCrystal_I2C::command(uint8_t v) { send(v, 0); }
size_t LiquidCrystal_I2C::write(uint8_t v) { send(v, RS); return 1; }

void LiquidCrystal_I2C::init() { begin(_cols, _rows); }
void LiquidCrystal_I2C::begin(uint8_t cols, uint8_t rows, uint8_t) {
  if (cols) _cols = cols;
  if (rows) _rows = rows;
  Wire.begin();
  delay(50);
  out(0);
  delay(100);
  /* the datasheet's wake-up: three 8-bit "function set" nibbles, then switch to 4-bit */
  nibble(0x30); delayMicroseconds(4500);
  nibble(0x30); delayMicroseconds(4500);
  nibble(0x30); delayMicroseconds(150);
  nibble(0x20);
  command(0x20 | (_rows > 1 ? 0x08 : 0));   /* 4-bit, 1 or 2 lines, 5x8 dots */
  _ctrl = 0x04; command(0x08 | _ctrl);      /* display on, no cursor, no blink */
  clear();
  _mode = 0x02; command(0x04 | _mode);      /* left to right, no shift */
  home();
}
void LiquidCrystal_I2C::clear() { command(0x01); delayMicroseconds(2000); }
void LiquidCrystal_I2C::home() { command(0x02); delayMicroseconds(2000); }
void LiquidCrystal_I2C::setCursor(uint8_t col, uint8_t row) {
  static const uint8_t start[4] = { 0x00, 0x40, 0x14, 0x54 };
  if (row >= _rows) row = _rows - 1;
  if (row > 3) row = 3;
  command(0x80 | (col + start[row]));
}
void LiquidCrystal_I2C::display()   { _ctrl |= 0x04;  command(0x08 | _ctrl); }
void LiquidCrystal_I2C::noDisplay() { _ctrl &= ~0x04; command(0x08 | _ctrl); }
void LiquidCrystal_I2C::cursor()    { _ctrl |= 0x02;  command(0x08 | _ctrl); }
void LiquidCrystal_I2C::noCursor()  { _ctrl &= ~0x02; command(0x08 | _ctrl); }
void LiquidCrystal_I2C::blink()     { _ctrl |= 0x01;  command(0x08 | _ctrl); }
void LiquidCrystal_I2C::noBlink()   { _ctrl &= ~0x01; command(0x08 | _ctrl); }
void LiquidCrystal_I2C::backlight()   { _bl = BL; out(0); }
void LiquidCrystal_I2C::noBacklight() { _bl = 0;  out(0); }
void LiquidCrystal_I2C::setBacklight(uint8_t on) { if (on) backlight(); else noBacklight(); }
void LiquidCrystal_I2C::scrollDisplayLeft()  { command(0x18); }
void LiquidCrystal_I2C::scrollDisplayRight() { command(0x1C); }
void LiquidCrystal_I2C::leftToRight()  { _mode |= 0x02;  command(0x04 | _mode); }
void LiquidCrystal_I2C::rightToLeft()  { _mode &= ~0x02; command(0x04 | _mode); }
void LiquidCrystal_I2C::autoscroll()   { _mode |= 0x01;  command(0x04 | _mode); }
void LiquidCrystal_I2C::noAutoscroll() { _mode &= ~0x01; command(0x04 | _mode); }
void LiquidCrystal_I2C::createChar(uint8_t slot, uint8_t map[]) {
  command(0x40 | ((slot & 7) << 3));
  for (uint8_t i = 0; i < 8; i++) write(map[i]);
}
void LiquidCrystal_I2C::createChar(uint8_t slot, const char *map) { createChar(slot, (uint8_t *)map); }
