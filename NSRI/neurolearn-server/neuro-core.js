/* ============================================================
   NeuroLearn shared core — date helpers, review engine,
   question bank, demo seeding.  Runs in Node (module.exports)
   and in the browser (globals).  No DOM / no dependencies.
   ============================================================ */
(function(root, factory){
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;      // Node
  else { for (var k in api) root[k] = api[k]; root.NeuroCore = api; }              // browser globals
})(typeof self !== 'undefined' ? self : this, function(){

  /* ---------- date helpers ---------- */
  function startOfDay(d){ var x = new Date(d); x.setHours(0,0,0,0); return x; }
  function todayDate(){ return startOfDay(new Date()); }
  function iso(d){ d = startOfDay(d); var m = d.getMonth()+1, day = d.getDate();
    return d.getFullYear()+'-'+(m<10?'0'+m:m)+'-'+(day<10?'0'+day:day); }
  function parseISO(s){ var p = String(s).split('-'); return new Date(+p[0], +p[1]-1, +p[2]); }
  function addDays(d,n){ var x = startOfDay(d); x.setDate(x.getDate()+n); return x; }
  function daysBetween(a,b){ return Math.round((startOfDay(b)-startOfDay(a))/86400000); }
  function todayISO(){ return iso(todayDate()); }

  /* ---------- review engine ---------- */
  var PRIORITIES = ['Highest','High','Medium-high','Medium','Low'];
  var PRIORITY_META = {
    'Highest':    {order:0, interval:0},
    'High':       {order:1, interval:1},
    'Medium-high':{order:2, interval:2},
    'Medium':     {order:3, interval:4},
    'Low':        {order:4, interval:7}
  };
  function pOrder(name){ return PRIORITY_META[name] ? PRIORITY_META[name].order : 3; }
  var CONF_LABEL = {low:'Low', medium:'Medium', high:'High'};
  var BASE_RULES = {
    'correct-high':    {priority:'Low',         interval:7, interp:'Knowledge appears secure.'},
    'correct-medium':  {priority:'Medium',      interval:4, interp:'You recalled the answer, but some uncertainty remains.'},
    'correct-low':     {priority:'Medium-high', interval:2, interp:'You answered correctly, but your confidence suggests the knowledge may still be fragile.'},
    'incorrect-low':   {priority:'High',        interval:1, interp:'You recognized that you were uncertain.'},
    'incorrect-medium':{priority:'High',        interval:1, interp:'This concept needs more practice.'},
    'incorrect-high':  {priority:'Highest',     interval:0, interp:'Possible misconception.'}
  };
  function intervalText(iv){ return iv===0 ? 'Today or next session' : (iv===1 ? 'in 1 day' : 'in '+iv+' days'); }

  /* applies an attempt to an item (mutates), returns feedback object */
  function scheduleReview(item, correct, confidence, dateISO, sessionId){
    var hist = item.history || [];
    var combo = (correct?'correct':'incorrect')+'-'+confidence;
    var base = BASE_RULES[combo];
    var priority = base.priority, interval = base.interval, interp = base.interp;
    var reason = '', mastered = item.mastered || false, misconception = false;
    var prevPriority = item.priority || 'Medium';
    var attempted = (item.attempts||0) > 0;

    if(correct){
      var cc = 1; for(var i=hist.length-1;i>=0 && hist[i].correct;i--) cc++;
      var prevHigh = hist.length && hist[hist.length-1].confidence==='high' && hist[hist.length-1].correct;
      if(confidence==='high' && cc>=2 && prevHigh){
        priority='Low'; interval=14; interp='Knowledge appears secure and stable.'; mastered=true;
        reason='Two correct, high-confidence reviews in a row — this concept looks well established, so it returns after a longer interval of about 14 days.';
      } else {
        if(attempted && pOrder(prevPriority) < pOrder(priority)){
          var easedIdx = Math.min(pOrder(priority), pOrder(prevPriority)+1);
          priority = PRIORITIES[easedIdx];
          interval = PRIORITY_META[priority].interval;
          reason = 'You got this right after earlier difficulty, so its priority is easing gradually to '+priority.toLowerCase()+' rather than dropping all at once. Next review '+intervalText(interval)+'.';
        } else {
          mastered = false;
          if(confidence==='high') reason='You answered correctly with high confidence, so this knowledge looks secure. It returns '+intervalText(interval)+' to keep it fresh.';
          else if(confidence==='medium') reason='Correct, but with some uncertainty. It comes back '+intervalText(interval)+' at a moderate spacing.';
          else reason='Correct, but low confidence suggests the memory is still fragile, so it returns sooner — '+intervalText(interval)+'.';
        }
      }
    } else {
      mastered = false;
      var ci = 1; for(var j=hist.length-1;j>=0 && !hist[j].correct;j--) ci++;
      if(confidence==='high'){
        priority='Highest'; interval=0; misconception=true;
        reason='A confident answer that turned out incorrect points to a possible misconception. This concept is prioritised to return today or in your next session so it can be corrected.';
      } else {
        if(attempted && ci>=2){
          var newIdx = Math.min(pOrder(prevPriority), pOrder(priority));
          newIdx = Math.max(0, newIdx-1);
          priority = PRIORITIES[newIdx];
          interval = PRIORITY_META[priority].interval;
          reason='This concept has been missed more than once, so its priority is raised and it returns '+intervalText(interval)+' for extra practice.';
        } else {
          reason = confidence==='low'
            ? 'You recognised you were unsure and it was incorrect — review the explanation and revisit it soon ('+intervalText(interval)+').'
            : 'This concept needs more practice, so it comes back soon ('+intervalText(interval)+').';
        }
      }
    }

    var nextReviewISO = iso(addDays(parseISO(dateISO), interval));
    hist.push({date:dateISO, correct:correct, confidence:confidence, sessionId:sessionId||null});
    item.history = hist;
    item.attempts = (item.attempts||0)+1;
    item.latestResult = correct;
    item.latestConfidence = confidence;
    item.priority = priority;
    item.nextReview = nextReviewISO;
    item.lastReviewed = dateISO;
    item.mastered = mastered;
    item.misconception = misconception;

    return {correct:correct, confidence:confidence, priority:priority, interval:interval,
      intervalText:intervalText(interval), interp:interp, reason:reason,
      nextReviewISO:nextReviewISO, misconception:misconception, mastered:mastered};
  }

  /* ---------- question bank (extracted for parity with the app) ---------- */
  var QUESTION_BANK = [{"id":"bio-nucleus","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"Which organelle acts as the cell's control centre, storing its genetic instructions?","choices":["Nucleus","Golgi apparatus","Ribosome","Vacuole"],"answer":0,"explanation":"The nucleus houses the cell's DNA and directs activities such as growth and protein production by controlling which genes are used.","demo":{"pattern":[[1,"m"],[1,"h"],[1,"h"]],"due":9,"recency":2}},{"id":"bio-mito","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"Which organelle is known as the 'powerhouse of the cell' because it converts glucose into usable energy?","choices":["Mitochondria","Nucleolus","Lysosome","Cell wall"],"answer":0,"explanation":"Mitochondria carry out cellular respiration, releasing the energy stored in glucose into ATP, a form the cell can use.","demo":{"pattern":[[1,"h"],[1,"h"]],"due":12,"recency":1}},{"id":"bio-golgi","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"Which organelle modifies, sorts, and packages proteins for transport — the cell's 'post office'?","choices":["Golgi apparatus","Rough ER","Centriole","Cytoskeleton"],"answer":0,"explanation":"The Golgi apparatus receives proteins from the endoplasmic reticulum, then modifies and packages them into vesicles for delivery.","demo":{"pattern":[[1,"m"]],"due":3,"recency":0}},{"id":"bio-rough-er","subject":"Biology","topic":"Cell Organelles","difficulty":"Medium","type":"mc","q":"What is the main job of the rough endoplasmic reticulum?","choices":["Assembling proteins","Making lipids only","Storing water","Producing spindle fibres"],"answer":0,"explanation":"The rough ER is studded with ribosomes that build proteins; the smooth ER instead makes lipids and helps detoxify the cell.","demo":{"pattern":[[0,"l"],[1,"l"]],"due":0,"recency":1}},{"id":"bio-nucleolus","subject":"Biology","topic":"Cell Organelles","difficulty":"Medium","type":"short","q":"Which structure inside the nucleus is responsible for making ribosomes?","answer":"The nucleolus","explanation":"The nucleolus is a dense region within the nucleus that assembles ribosomes, which then build the cell's proteins.","demo":{"pattern":[[0,"m"]],"due":-1,"recency":0}},{"id":"bio-chloroplast","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"Which organelle, found in plant cells, captures sunlight to make food through photosynthesis?","choices":["Chloroplast","Mitochondria","Lysosome","Nucleus"],"answer":0,"explanation":"Chloroplasts contain chlorophyll, which absorbs light energy used to convert carbon dioxide and water into glucose.","demo":{"pattern":[[1,"h"]],"due":6,"recency":2}},{"id":"bio-plantonly","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"Which of these structures is found in plant cells but NOT in animal cells?","choices":["Cell wall","Mitochondria","Nucleus","Ribosomes"],"answer":0,"explanation":"A rigid cell wall of cellulose surrounds plant cells for support; animal cells lack it. Chloroplasts and a large central vacuole are also plant-specific.","demo":{"pattern":[[1,"m"],[1,"m"]],"due":4,"recency":1}},{"id":"bio-lysosome","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"Which organelle is filled with enzymes that break down waste and cellular debris?","choices":["Lysosome","Golgi apparatus","Nucleolus","Chloroplast"],"answer":0,"explanation":"Lysosomes act like the cell's recycling and waste-disposal centre, using digestive enzymes to break down unwanted material.","demo":{"pattern":[],"due":0,"recency":0}},{"id":"bio-vacuole","subject":"Biology","topic":"Cell Organelles","difficulty":"Easy","type":"mc","q":"What is the main role of the large central vacuole in a plant cell?","choices":["Storing water to keep the plant firm","Producing energy","Building proteins","Dividing the chromosomes"],"answer":0,"explanation":"When full of water, the central vacuole presses outward and keeps the plant firm; when it loses water, the plant wilts.","demo":{"pattern":[[0,"l"]],"due":-2,"recency":0}},{"id":"bio-cancer-growth","subject":"Biology","topic":"Cancer Cells","difficulty":"Easy","type":"mc","q":"How do cancer cells differ from normal cells in the way they grow and divide?","choices":["They divide uncontrollably and ignore signals to stop","They stop dividing too early","They never divide","They divide only in sunlight"],"answer":0,"explanation":"Normal cells divide in a controlled way and stop when enough cells exist. Cancer cells ignore these stop signals and keep multiplying.","demo":{"pattern":[[1,"h"],[1,"h"]],"due":11,"recency":3}},{"id":"bio-cancer-nucleus","subject":"Biology","topic":"Cancer Cells","difficulty":"Medium","type":"mc","q":"Compared with a normal cell, the nucleus of a cancer cell usually appears:","choices":["Larger and darker","Smaller and lighter","Perfectly round and pale","Completely absent"],"answer":0,"explanation":"Cancer cells often have a nucleus that is enlarged and stains darker because of their abnormal, disorganised genetic material.","demo":{"pattern":[[0,"h"]],"due":0,"recency":0}},{"id":"bio-cancer-immune","subject":"Biology","topic":"Cancer Cells","difficulty":"Medium","type":"short","q":"Name one way cancer cells manage to keep growing inside the body despite the immune system.","answer":"They hide from (evade) the immune system","explanation":"Cancer cells can disguise themselves so the immune system does not recognise them as threats, allowing them to keep growing.","demo":{"pattern":[[0,"m"],[0,"m"]],"due":-1,"recency":0}},{"id":"bio-interphase","subject":"Biology","topic":"Mitosis","difficulty":"Easy","type":"mc","q":"Which stage of the cell cycle is the longest, where the cell grows and copies its DNA?","choices":["Interphase","Metaphase","Anaphase","Telophase"],"answer":0,"explanation":"Cells spend about 90% of their time in interphase, carrying out normal functions, growing, and replicating their DNA before division.","demo":{"pattern":[[1,"m"],[1,"h"]],"due":7,"recency":2}},{"id":"bio-metaphase","subject":"Biology","topic":"Mitosis","difficulty":"Easy","type":"mc","q":"During which phase of mitosis do the chromosomes line up along the middle of the cell?","choices":["Metaphase","Prophase","Telophase","Interphase"],"answer":0,"explanation":"In metaphase, spindle fibres pull the chromosomes into a straight line across the cell's equator, called the metaphase plate.","demo":{"pattern":[[1,"l"]],"due":0,"recency":0}},{"id":"bio-anaphase","subject":"Biology","topic":"Mitosis","difficulty":"Medium","type":"mc","q":"What key event happens during anaphase?","choices":["Sister chromatids are pulled to opposite poles","The nuclear membrane reforms","DNA is copied","Chromatin first becomes visible"],"answer":0,"explanation":"In anaphase the centromeres split and spindle fibres shorten, dragging the sister chromatids to opposite ends of the cell.","demo":{"pattern":[[0,"l"],[1,"m"]],"due":3,"recency":1}},{"id":"bio-prophase","subject":"Biology","topic":"Mitosis","difficulty":"Easy","type":"mc","q":"In prophase, loose chromatin condenses into what visible structures?","choices":["X-shaped chromosomes","Ribosomes","Vacuoles","Alveoli"],"answer":0,"explanation":"During prophase, thin chromatin coils tightly into condensed, X-shaped chromosomes, and spindle fibres begin forming from the centrioles.","demo":{"pattern":[],"due":0,"recency":0}},{"id":"bio-cytokinesis","subject":"Biology","topic":"Mitosis","difficulty":"Medium","type":"short","q":"What is cytokinesis?","answer":"The division of the cytoplasm that splits one cell into two daughter cells","explanation":"Cytokinesis is the final step of cell division, where the cytoplasm and organelles separate to form two complete daughter cells.","demo":{"pattern":[[1,"m"]],"due":4,"recency":2}},{"id":"bio-cytokinesis-plant","subject":"Biology","topic":"Mitosis","difficulty":"Hard","type":"mc","q":"How does cytokinesis in plant cells differ from animal cells?","choices":["A cell plate forms instead of the membrane pinching inward","Plant cells skip cytokinesis","Plant cells split into four","The nucleus divides twice"],"answer":0,"explanation":"Because a rigid cell wall prevents pinching, plant cells build a new cell plate across the middle; animal cells pinch inward with a cleavage furrow.","demo":{"pattern":[[0,"h"],[0,"m"]],"due":-1,"recency":0}},{"id":"phys-smallintestine","subject":"Human Physiology","topic":"Digestive System","difficulty":"Easy","type":"mc","q":"Where does most nutrient absorption take place in the digestive system?","choices":["Small intestine","Stomach","Large intestine","Oesophagus"],"answer":0,"explanation":"The small intestine is lined with tiny finger-like villi that greatly increase surface area, making it the main site of nutrient absorption.","demo":{"pattern":[[1,"h"],[1,"h"]],"due":13,"recency":3}},{"id":"phys-leftventricle","subject":"Human Physiology","topic":"Circulatory System","difficulty":"Easy","type":"mc","q":"Why is the wall of the left ventricle thicker than the right ventricle?","choices":["It must pump blood at high pressure to the whole body","It only pumps to the lungs","It stores oxygen","It filters waste"],"answer":0,"explanation":"The left ventricle pushes oxygenated blood around the entire body, so it needs a thicker, more muscular wall to generate high pressure.","demo":{"pattern":[[0,"m"],[1,"m"]],"due":3,"recency":1}},{"id":"phys-capillaries","subject":"Human Physiology","topic":"Circulatory System","difficulty":"Easy","type":"mc","q":"What feature of capillaries allows oxygen and nutrients to pass into body tissues?","choices":["Their walls are only one cell thick","They have thick muscular walls","They contain valves","They are the widest vessels"],"answer":0,"explanation":"Capillary walls are just one cell thick, so gases and nutrients can diffuse easily between the blood and surrounding tissues.","demo":{"pattern":[[1,"l"]],"due":0,"recency":0}},{"id":"phys-alveoli","subject":"Human Physiology","topic":"Respiratory System","difficulty":"Easy","type":"mc","q":"In which structures of the lungs does gas exchange actually occur?","choices":["Alveoli","Bronchi","Trachea","Diaphragm"],"answer":0,"explanation":"Alveoli are tiny air sacs where oxygen diffuses into the blood and carbon dioxide diffuses out to be exhaled.","demo":{"pattern":[[1,"h"]],"due":6,"recency":2}},{"id":"phys-diaphragm","subject":"Human Physiology","topic":"Respiratory System","difficulty":"Easy","type":"mc","q":"What happens to the diaphragm when you breathe in (inhale)?","choices":["It contracts and moves down","It relaxes and moves up","It stays completely still","It splits in two"],"answer":0,"explanation":"During inhalation the diaphragm contracts and flattens downward, expanding the chest and drawing air into the lungs.","demo":{"pattern":[[0,"h"]],"due":-1,"recency":0}},{"id":"phys-kidney","subject":"Human Physiology","topic":"Excretory System","difficulty":"Easy","type":"short","q":"What is the main function of the kidneys in the excretory system?","answer":"To filter waste from the blood and produce urine","explanation":"The kidneys filter the blood, removing liquid waste and excess water, which then leaves the body as urine.","demo":{"pattern":[[1,"m"]],"due":4,"recency":1}},{"id":"phys-veins","subject":"Human Physiology","topic":"Circulatory System","difficulty":"Easy","type":"mc","q":"Which blood vessels contain valves that stop blood from flowing backward?","choices":["Veins","Arteries","Capillaries","Alveoli"],"answer":0,"explanation":"Veins carry blood back to the heart under low pressure, so they contain one-way valves that prevent backflow.","demo":{"pattern":[],"due":0,"recency":0}},{"id":"bio-objective","subject":"Biology","topic":"Microscopes","difficulty":"Easy","type":"mc","q":"Which part of a compound light microscope produces most of the magnification?","choices":["The objective lens","The base","The diaphragm","The arm"],"answer":0,"explanation":"The objective lenses sit closest to the specimen and provide most of the magnification; the eyepiece then magnifies the image further.","demo":{"pattern":[[1,"l"],[1,"m"]],"due":3,"recency":2}},{"id":"bio-totalmag","subject":"Biology","topic":"Microscopes","difficulty":"Hard","type":"mc","q":"If the eyepiece magnifies 10x and the high-power objective magnifies 40x, what is the total magnification?","choices":["400x","50x","140x","4x"],"answer":0,"explanation":"Total magnification is found by multiplying the eyepiece by the objective: 10 x 40 = 400x.","demo":{"pattern":[[0,"h"]],"due":0,"recency":0}},{"id":"phy-law-reflection","subject":"Physics","topic":"Reflection","difficulty":"Easy","type":"mc","q":"According to the first law of reflection, the angle of incidence is always:","choices":["Equal to the angle of reflection","Twice the angle of reflection","Zero","Greater than 90 degrees"],"answer":0,"explanation":"The first law of reflection states that light reflects so the angle of incidence equals the angle of reflection, both measured from the normal.","demo":{"pattern":[[1,"m"],[1,"h"]],"due":7,"recency":2}},{"id":"phy-specular","subject":"Physics","topic":"Reflection","difficulty":"Easy","type":"mc","q":"What type of reflection occurs when light hits a smooth, mirror-like surface?","choices":["Specular reflection","Diffuse reflection","Refraction","Absorption"],"answer":0,"explanation":"On a smooth surface the normals are parallel, so reflected rays stay organised — this is specular reflection. Rough surfaces cause scattered, diffuse reflection.","demo":{"pattern":[[0,"l"],[1,"l"]],"due":0,"recency":1}},{"id":"phy-plane-mirror","subject":"Physics","topic":"Reflection","difficulty":"Easy","type":"mc","q":"A plane (flat) mirror produces an image that is:","choices":["Virtual, upright, and the same size as the object","Real and upside down","Larger than the object","Smaller and inverted"],"answer":0,"explanation":"A plane mirror forms a virtual, upright image the same size as the object, appearing as far behind the mirror as the object is in front, with left-right (lateral) inversion.","demo":{"pattern":[[1,"m"]],"due":4,"recency":1}},{"id":"phy-lateral","subject":"Physics","topic":"Reflection","difficulty":"Medium","type":"short","q":"What is meant by 'lateral inversion' in a plane mirror?","answer":"The left and right of the image appear reversed","explanation":"Lateral inversion is the left-right reversal you see in a mirror — for example, printed text appears backwards.","demo":{"pattern":[],"due":0,"recency":0}},{"id":"phy-refraction-def","subject":"Physics","topic":"Refraction","difficulty":"Easy","type":"mc","q":"Refraction is best described as:","choices":["The bending of light as it passes between materials of different refractive index","Light bouncing off a surface","Light being absorbed by a surface","Light travelling in a straight line"],"answer":0,"explanation":"Refraction is the bending of light when it moves at an angle from one material to another because its speed changes between the media.","demo":{"pattern":[[1,"h"]],"due":6,"recency":3}},{"id":"phy-refraction-index","subject":"Physics","topic":"Refraction","difficulty":"Medium","type":"mc","q":"In the equation n = c / v for index of refraction, what does 'v' represent?","choices":["The speed of light in the material","The speed of light in a vacuum","The wavelength of light","The angle of incidence"],"answer":0,"explanation":"Here c is the speed of light in a vacuum and v is its slower speed inside the material; dividing them gives the refractive index n.","demo":{"pattern":[[0,"m"]],"due":-1,"recency":0}},{"id":"phy-convex-lens","subject":"Physics","topic":"Refraction","difficulty":"Medium","type":"mc","q":"How does a convex (converging) lens affect parallel light rays passing through it?","choices":["It bends them inward to meet at a focal point","It spreads them apart","It stops them completely","It changes their colour"],"answer":0,"explanation":"A convex lens refracts parallel rays inward so they converge at a single focal point; a concave lens spreads rays apart.","demo":{"pattern":[[1,"m"],[1,"h"]],"due":8,"recency":2}}];

  var STUDY_DAYS_AGO = [24,21,17,13,9,5,4,3,2,1];

  /* builds the seed set of items with realistic demo history */
  function buildDemoItems(){
    var TODAY = todayDate();
    return QUESTION_BANK.map(function(q){
      var item = {
        id:q.id, subject:q.subject, topic:q.topic, difficulty:q.difficulty, type:q.type,
        q:q.q, choices:q.choices?q.choices.slice():null, answer:q.answer, explanation:q.explanation,
        history:[], attempts:0, latestResult:null, latestConfidence:null,
        priority:'Medium', nextReview:iso(TODAY), lastReviewed:null, mastered:false, misconception:false
      };
      var pat = q.demo.pattern || [];
      if(pat.length){
        var recency = q.demo.recency||0;
        var endIdx = STUDY_DAYS_AGO.length-1-recency;
        var startIdx = endIdx-(pat.length-1);
        for(var i=0;i<pat.length;i++){
          var idx = startIdx+i; if(idx<0) idx=0;
          var dISO = iso(addDays(TODAY, -STUDY_DAYS_AGO[idx]));
          var correct = pat[i][0]===1;
          var conf = {l:'low',m:'medium',h:'high'}[pat[i][1]];
          scheduleReview(item, correct, conf, dISO, 'demo');
        }
        item.nextReview = iso(addDays(TODAY, q.demo.due));
      } else {
        item.priority='Medium'; item.nextReview=iso(TODAY);
      }
      return item;
    });
  }

  return {
    startOfDay:startOfDay, todayDate:todayDate, iso:iso, parseISO:parseISO, addDays:addDays,
    daysBetween:daysBetween, todayISO:todayISO,
    PRIORITIES:PRIORITIES, PRIORITY_META:PRIORITY_META, pOrder:pOrder, CONF_LABEL:CONF_LABEL,
    BASE_RULES:BASE_RULES, intervalText:intervalText, scheduleReview:scheduleReview,
    QUESTION_BANK:QUESTION_BANK, STUDY_DAYS_AGO:STUDY_DAYS_AGO, buildDemoItems:buildDemoItems
  };
});
