/* ==========================================================================
   Your settings. This is the only JavaScript file you normally need to edit.
   Times for each function live in index.html (data-start="…" on each <li class="ev">).
   This copy is the Jepur (bride's side) invitation from 02.pdf, live at https://wedding.aiverse.ovh/.
   ========================================================================== */
window.INVITE = {
  // Used in calendar entries and in the RSVP message.
  couple: 'Disha & Mit',
  hashtag: '',                    // set to '' to hide the hashtag on the card and in the footer

  // The address you host this on, e.g. 'https://invite.example.com/'.
  // Added to the "Add to calendar" notes. Leave '' to skip.
   siteUrl: 'https://wedding-2-i5ic.onrender.com/',

  // The flip clock runs to this moment (Hast Melap, 10:30 AM IST).
  muhurat: '2027-02-12T10:30:00+05:30',

  // RSVP over WhatsApp. Put the number that should receive replies, digits only,
  // with country code, e.g. '919876543210'. Leave '' and the RSVP section stays hidden.
  whatsapp: '',
  countryCode: '91',                   // added if you type a 10-digit number without one

  // Optional background music, shown as a small play/pause button (never autoplays).
  // Drop an .mp3 into assets/audio/ and point to it, e.g. 'assets/audio/shehnai.mp3'.
  music: '',

  // Where each function happens. 'map' and 'dir' are the buttons on the venue cards
  // (the "Map" chip on each function card uses 'map' too).
  // Replace the search links with the exact "Share" link from Google Maps once you have the pin.
  venues: {
    vadi: {
      name: 'New Rajwadi Thath Garden Restaurant, Kalol',
      address: 'Kalol, Ta. Kalol, Dist. Gandhinagar, Gujarat',
      map: 'https://www.google.com/maps/place/New+Rajwadi+Thath+Garden+Restaurant/@23.2507075,72.4790637,17z/data=!3m1!4b1!4m6!3m5!1s0x395c25ce542812f1:0xc685bb7f359fe947!8m2!3d23.2507075!4d72.4816386!16s%2Fg%2F11f15lyyvj?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D',
      // Directions to the same pin (Mahakali Dham, Jepur: 23.6273568, 72.7884509).
      dir: 'https://www.google.com/maps/dir/23.0391808,72.5680128/New+Rajwadi+Thath+Garden+Restaurant,+Panchvati+Area,+SHIVASHRAY+RESIDENCY,+New,+B%2Fh,+Highway,+Kalol,+Gujarat+382721/@23.1899923,72.4434014,12.09z/data=!4m9!4m8!1m1!4e1!1m5!1m1!1s0x395c25ce542812f1:0xc685bb7f359fe947!2m2!1d72.4816386!2d23.2507075?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D'
    },
    home: {
      name: 'Ramji Mandir Ni Same , Bhadol',
      address: 'Bhadol , Ta. Kalol, Dist. Gandhinagar , Gujarat',
      map: 'https://www.google.com/maps/place/Bhadol,+Gujarat+382740/@23.3055764,72.5327468,17z/data=!3m1!4b1!4m6!3m5!1s0x395c2f9178bb3b0b:0xcb7d8d0659d7e214!8m2!3d23.3051861!4d72.5345322!16s%2Fg%2F1tc_cnh7?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D',
      dir: 'https://www.google.com/maps/dir/23.0391808,72.5680128/Bhadol,+Gujarat+382740/@23.1714161,72.3901546,11z/data=!3m1!4b1!4m9!4m8!1m1!4e1!1m5!1m1!1s0x395c2f9178bb3b0b:0xcb7d8d0659d7e214!2m2!1d72.5345322!2d23.3051861?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D'
    }
  }
};
