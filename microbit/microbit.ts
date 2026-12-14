// Microsoft MakeCode for micro:bit V2 の「JavaScript」に貼り付けます。
// SKU 5303 を SKU 5297 の P0 コネクターに接続します。
// USB シリアルへ 30 ms ごとに 1 行の JSON を送信します。

serial.redirectToUSB();
serial.setBaudRate(BaudRate.BaudRate115200);

basic.forever(function () {
    const bend = pins.analogReadPin(AnalogPin.P0);
    const roll = input.rotation(Rotation.Roll);
    serial.writeLine("{\"bend\":" + bend + ",\"roll\":" + roll + "}");
    basic.pause(30);
});
