// Nominal 200 samples/s, Arduino Uno A0, USB serial 115200 baud.
// Use only voltages within your board's ADC input range.
// Output: ADC codes, not calibrated volts; timing is not hardware-verified.
const unsigned long periodUs = 5000;
unsigned long nextSample;
void setup() {
  Serial.begin(115200);
  nextSample = micros() + periodUs;
}
void loop() {
  unsigned long now = micros();
  if ((long)(now - nextSample) >= 0) {
    nextSample += periodUs;
    if ((long)(now - nextSample) >= 0) nextSample = now + periodUs;
    Serial.println(analogRead(A0));
  }
}
