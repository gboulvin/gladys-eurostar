# Eurostar

Próximas salidas de Eurostar según el horario abierto oficial (nube). Son horas programadas: los datos abiertos no incluyen retrasos.

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Eurostar** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración**. Elija la **estación de salida** y, si quiere, la **estación de llegada** (nombre de estación o ciudad: Paris-Nord, Londres, Bruselas...). Déjela vacía para seguir todos los trenes que salen de la estación. **Aviso de salida** fija el plazo del disparador de escena e **Intervalo de actualización** la frecuencia de actualización. El botón **Probar los horarios** comprueba la descarga. El horario procede de los datos abiertos de Eurostar y se guarda en caché un día.

## Uso

El dispositivo **Eurostar next departure** (añádalo desde los dispositivos descubiertos) muestra los minutos hasta la próxima salida y un texto como `17:31 · 9040 → Paris-Nord`. Las horas son las del horario, en la hora local de cada estación: el feed abierto no publica retrasos, así que un tren retrasado no se indica.

## Escenas y paneles

- **Disparador «Salida inminente»**: se activa una vez por tren cuando sale dentro del plazo configurado. Variables: train, origin, destination, departure_time, minutes.
- **Acción «Obtener la próxima salida»**: salidas found, train, departure_time, minutes, para el trayecto configurado o para estaciones elegidas en la escena.
- **Acción «Actualizar los horarios»**: vuelve a descargar el horario.
- **Widget «Próximos trenes Eurostar»**: las cuatro próximas salidas con los minutos restantes y un botón para actualizar.
