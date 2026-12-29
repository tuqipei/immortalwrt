'use strict';

'require view';
'require fs';
'require ui';

function parseInfo(stdout) {
	var d = {};

	(stdout || '').split(/\r?\n/).forEach(function(line) {
		var i = line.indexOf('=');
		if (i > 0)
			d[line.slice(0, i)] = line.slice(i + 1);
	});

	return d;
}

function macOrDash(v) {
	if (!v || v === '00:00:00:00:00:00' || v === 'ff:ff:ff:ff:ff:ff')
		return '-';
	return v;
}

function row(label, value) {
	return E('tr', { 'class': 'tr' }, [
		E('td', { 'class': 'td', 'width': '35%' }, label),
		E('td', { 'class': 'td' }, value || '-')
	]);
}

return view.extend({
	load: function() {
		return Promise.all([
			L.resolveDefault(fs.exec('/usr/sbin/ds100-info'), {}),
			L.resolveDefault(fs.exec('/usr/sbin/ds100-usb', ['status']), {})
		]);
	},

	render: function(results) {
		var d = parseInfo(results && results[0] && results[0].stdout);
		var u = parseInfo(results && results[1] && results[1].stdout);
		var rows = [
			row(_('Model'), d.MODEL),
			row(_('Firmware'), d.FIRMWARE),
			row(_('bdinfo base MAC (offset 0xde00)'), macOrDash(d.BDINFO_MAC)),
			row(_('GMAC0 MAC (base)'), macOrDash(d.GMAC0_MAC)),
			row(_('GMAC1 MAC (base+1)'), macOrDash(d.GMAC1_MAC)),
			row(_('LAN MAC (base+2)'), macOrDash(d.LAN_MAC)),
			row(_('WAN MAC (base+3)'), macOrDash(d.WAN_MAC)),
			row(_('WiFi 2.4G MAC (base+4)'), macOrDash(d.WIFI2G_MAC)),
			row(_('WiFi 5G MAC (base+5)'), macOrDash(d.WIFI5G_MAC))
		];
		var usbMode = u.USB_MODE === 'usb2' ? 'usb2' : 'usb3';
		var usbPorts = parseInt(u.USB3_PORTS || '0', 10) || 0;
		var usbText = usbMode === 'usb2'
			? _('Current USB mode: USB 2.0 only')
			: _('Current USB mode: USB 3.0');
		var usbButton = E('button', {
			'class': 'btn cbi-button cbi-button-action',
			'type': 'button'
		}, usbMode === 'usb2' ? _('Switch to USB 3.0') : _('Switch to USB 2.0 only'));

		if (usbPorts > 0) {
			usbButton.addEventListener('click', function() {
				usbButton.disabled = true;
				fs.exec('/usr/sbin/ds100-usb', ['mode', usbMode === 'usb2' ? 'usb3' : 'usb2']).then(function(r) {
					if (r && r.code === 0) {
						ui.addNotification(null, E('p', {}, _('USB mode changed. Reconnect USB devices if needed.')), 'info');
						window.location.reload();
					} else {
						var msg = ((r && (r.stderr || r.stdout)) || '').trim() || 'error';
						ui.addNotification(null, E('p', {}, _('Unable to switch USB mode: %s').format(msg)), 'error');
						usbButton.disabled = false;
					}
				}).catch(function(err) {
					var msg = (err && err.message) ? err.message : String(err);
					ui.addNotification(null, E('p', {}, _('Unable to switch USB mode: %s').format(msg)), 'error');
					usbButton.disabled = false;
				});
			});
		} else {
			usbButton.disabled = true;
			usbText += ' — ' + _('USB 3.0 port not found.');
		}

		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, _('DS100 board information')),
			E('div', { 'class': 'cbi-map-descr' },
				_('Read-only board information. All MAC addresses are derived from the bdinfo base MAC at offset 0xde00; Factory MAC fields are not used.')),
			E('fieldset', { 'class': 'cbi-section' }, [
				E('table', { 'class': 'table' }, [ E('tbody', {}, rows) ])
			]),
			E('fieldset', { 'class': 'cbi-section' }, [
				E('p', {}, [
					E('a', { 'href': L.url('admin/network/wireless') }, _('Wireless settings')),
					' | ',
					E('a', { 'href': L.url('admin/modem/qmodem') }, _('QModem page'))
				])
			]),
			E('fieldset', { 'class': 'cbi-section' }, [
				E('h3', {}, _('USB mode')),
				E('div', { 'class': 'cbi-section-descr' },
					_('USB 3.0 is faster. USB 2.0 can reduce 2.4 GHz Wi-Fi interference. Switching resets USB devices; reconnect them if needed.')),
				E('p', {}, usbText),
				E('p', {}, [ usbButton ])
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
