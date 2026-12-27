/* Phoebe's Plumbing: content for the finder, the price list and the booking flow.
   All prices are sample prices in Philippine pesos. */
window.PP_DATA = {
  emergencyFee: 800,
  inspection: 350,
  groups: ['Repairs', 'Drains', 'Installations', 'Tanks and pumps'],
  services: [
    { id: 'tap', group: 'Repairs', name: 'Tap repair', note: 'New washer or cartridge, aerator cleaned', lo: 450, hi: 900 },
    { id: 'flush', group: 'Repairs', name: 'Toilet flush repair', note: 'Flapper, fill valve or handle', lo: 600, hi: 1200 },
    { id: 'undersink', group: 'Repairs', name: 'Under-sink leak or trap', note: 'Slip nuts, trap or supply hose', lo: 500, hi: 1200 },
    { id: 'heatfix', group: 'Repairs', name: 'Shower heater check and repair', note: 'Water flow, inlet filter and connections checked', lo: 600, hi: 1500 },
    { id: 'pipe', group: 'Repairs', name: 'Pipe leak repair', note: 'Failed section cut out and replaced', lo: 1200, hi: 3500 },
    { id: 'drain', group: 'Drains', name: 'Basin or floor drain clearing', note: 'Hair and soap cleared by hand or cable', lo: 800, hi: 1800 },
    { id: 'sink', group: 'Drains', name: 'Kitchen sink clearing', note: 'Trap cleaned, line cabled', lo: 800, hi: 1800 },
    { id: 'unblock', group: 'Drains', name: 'Toilet unblocking', note: 'Plunger or closet auger', lo: 1000, hi: 2500 },
    { id: 'fitting', group: 'Installations', name: 'Tap or fixture fitting', note: 'You supply the fixture, we fit and seal it', lo: 600, hi: 1200 },
    { id: 'heater', group: 'Installations', name: 'Shower heater installation', note: 'Unit not included. Mounting, water lines, leak test', lo: 1500, hi: 2500 },
    { id: 'toilet', group: 'Installations', name: 'Toilet installation', note: 'Old bowl out, new bowl set and sealed', lo: 2000, hi: 3500 },
    { id: 'pump', group: 'Tanks and pumps', name: 'Pressure pump service', note: 'Pressure switch, tank air charge, check valve', lo: 1200, hi: 3500 },
    { id: 'float', group: 'Tanks and pumps', name: 'Tank float valve replacement', note: 'Stops an overflowing or empty tank', lo: 700, hi: 1500 },
    { id: 'inspect', group: null, name: 'Not sure, inspect first', note: 'Inspection only, credited to the job', lo: 350, hi: 350 }
  ],
  tags: { leaking: 'Leaking', blocked: 'Blocked', heat: 'Heat and pressure' },
  /* Hotspot positions are percentages of the photo, set by eye on the actual pictures.
     Problems without a position are not visible in the photo and stay in the list only. */
  rooms: {
    bathroom: {
      label: 'Bathroom',
      items: [
        { id: 'basin-tap', x: 72.5, y: 48 },
        { id: 'toilet-running', x: 20, y: 45.5 },
        { id: 'toilet-blocked', x: 14, y: 77 },
        { id: 'floor-drain', x: 44, y: 68 },
        { id: 'heater' },
        { id: 'burst' }
      ]
    },
    kitchen: {
      label: 'Kitchen',
      items: [
        { id: 'tap-weak', x: 63.5, y: 13.5 },
        { id: 'sink-leak', x: 27.5, y: 86 },
        { id: 'sink-blocked', x: 65.5, y: 61 },
        { id: 'burst' }
      ]
    }
  },
  problems: {
    'basin-tap': {
      title: 'Basin tap drips', tag: 'leaking', service: 'tap', lo: 450, hi: 900,
      where: 'The tap on the basin',
      probably: 'A worn washer or cartridge inside the tap. The seal no longer closes fully, so water gets past even when the handle is off.',
      now: ['Close the angle valve under the basin.', 'If there is no angle valve, close the main valve at the water meter.', 'Count the drips with the leak meter below to see what it costs.'],
      dont: 'Do not overtighten the handle. It chews up the washer and makes the drip worse.'
    },
    'toilet-running': {
      title: 'Toilet keeps running', tag: 'leaking', service: 'flush', lo: 600, hi: 1200,
      where: 'The flush plate and the tank behind it',
      probably: 'A worn flapper or fill valve in the tank. Water slips from the tank into the bowl all day, often without a sound.',
      now: ['Put a few drops of food colouring in the tank.', 'Wait 15 minutes without flushing. Colour in the bowl confirms it.', 'Close the angle valve between uses until it is fixed.'],
      dont: 'Do not keep jiggling the handle. It hides the fault and wears the linkage.'
    },
    'toilet-blocked': {
      title: 'Toilet blocked', tag: 'blocked', service: 'unblock', lo: 1000, hi: 2500,
      where: 'The toilet bowl',
      probably: 'Too much paper, or something that should not have been flushed, stuck in the bend of the bowl.',
      now: ['Stop flushing. A second flush is what floods the floor.', 'Close the angle valve.', 'Use a flange plunger. Seal it over the outlet and push steadily ten times.'],
      dont: 'Do not pour chemical cleaner and then plunge. It splashes back on skin and eyes.'
    },
    'floor-drain': {
      title: 'Floor or shower drain slow', tag: 'blocked', service: 'drain', lo: 800, hi: 1800,
      where: 'The floor of the shower',
      probably: 'Hair and soap built up just under the grate or in the trap below it.',
      now: ['Lift the grate.', 'Clear what you can reach with a gloved hand or a bent wire.', 'Pour in a pail of clean water and watch how fast it goes.'],
      dont: 'No chemical cleaners. They sit in the trap and burn whoever opens it next.'
    },
    'heater': {
      title: 'Shower heater cold or tripping', tag: 'heat', service: 'heatfix', lo: 600, hi: 1500, priceNote: 'A new unit, if one is needed, is quoted separately',
      where: 'Not in this photo: the heater on the shower wall',
      probably: 'A tripped breaker, low water pressure at the heater, or a failed heating element or thermostat.',
      now: ['If it tripped while someone was showering, or the unit is wet or dripping, leave the breaker off and do not use the shower.', 'If the unit is dry and the water is only cold, reset the breaker once.', 'If it trips again, switch it off and leave it off until it has been checked.'],
      dont: 'Do not open the unit or touch it with wet hands.'
    },
    'tap-weak': {
      title: 'Tap weak', tag: 'heat', service: 'tap', lo: 450, hi: 900,
      where: 'The tip of the spout',
      probably: 'A clogged aerator, the small screen at the tip of the spout. Grit and scale collect there.',
      now: ['Unscrew the aerator at the tip of the spout.', 'Rinse it, soak it in vinegar for an hour, then refit it.', 'If every tap is weak, check that the main valve is fully open, then the tank and pump.'],
      dont: 'Do not grip the aerator with bare pliers. Wrap a cloth around it first.'
    },
    'sink-leak': {
      title: 'Leak under the sink', tag: 'leaking', service: 'undersink', lo: 500, hi: 1200,
      where: 'Inside the cabinet, under the bowl',
      probably: 'A loose slip nut on the trap or a failed supply hose.',
      now: ['Put a basin under the leak.', 'Close the angle valve.', 'Hand-tighten the slip nut on the trap.'],
      dont: 'Do not use the sink until it is dry underneath.'
    },
    'sink-blocked': {
      title: 'Sink blocked', tag: 'blocked', service: 'sink', lo: 800, hi: 1800,
      where: 'The sink bowl and its drain',
      probably: 'Grease and food packed in the trap or in the line behind it.',
      now: ['Cover the second bowl or the overflow with a wet cloth.', 'Plunge with steady strokes.', 'Put a bucket under the trap, unscrew it and clean it out.'],
      dont: 'No boiling water into PVC pipes and no oil down the drain.'
    },
    'burst': {
      title: 'Burst or spraying pipe', tag: 'leaking', service: 'pipe', lo: 1200, hi: 3500, priceNote: 'Plus the ₱800 emergency fee', emergency: true,
      where: 'Not in this photo: any pipe, inside a wall or out in the open',
      probably: 'A split pipe or a failed fitting under pressure. It will not stop on its own.',
      now: ['Close the main valve at the water meter.', 'If you have a tank or a pump, switch off the pump and close the tank outlet valve.', 'Open the lowest tap to drain the pipes.', 'Keep water away from outlets.'],
      dont: 'Do not wait for it to slow down, and do not touch wet switches.'
    }
  },
  towns: ['San Jose de Buenavista', 'Sibalom', 'Hamtic', 'Belison', 'Patnongon'],
  slots: ['8 to 10 in the morning', '10 to 12 in the morning', '1 to 3 in the afternoon', '3 to 5 in the afternoon'],
  slotShort: ['8 to 10', '10 to 12', '1 to 3', '3 to 5'],
  waitNormal: ['Clear the space under the sink or around the fixture.', 'Find the main valve at your water meter, and the tank outlet valve if you have a tank, so they can be closed quickly.', 'Take a photo of the problem and of any part you have already bought.'],
  waitEmergency: ['Keep the main valve at the water meter closed.', 'If you have a tank or a pump, keep the pump off and the tank outlet valve closed.', 'Open the lowest tap to drain what is left in the pipes.', 'Keep water away from outlets. Switch off the breaker if water is close to one.', 'Catch and mop what you can, and take a photo.']
};
