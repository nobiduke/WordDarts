import json

with open('temp.json', 'r') as infile:
    obj = json.load(infile)
    output = {}
    output['grid'] = obj['grid']['cells']
    output['clues'] = [{'clue': v, 'answer': k} for k, v in obj['clues'].items()]
    with open('temp2.json', 'w') as outfile:
        json.dump(output, outfile)